---
name: contact-filter
description: >-
  Work with the ChatbotX contact filter system — the shared filter model behind
  the contacts list, conversations, and broadcast audiences. Use when adding a
  filter field or operator, changing the filter UI, editing the SQL query
  builder, or enforcing an audience constraint. Covers the definitions
  single-source, the two operator-rule sources that must stay in sync, NULL /
  negation three-valued logic, relation EXISTS subqueries, and the excludeFields
  mechanism.
---

# Contact Filter

A reusable, structured filter (`{ operator, conditions[] }`, with one level of nested groups)
applied to contacts. Frontend: `apps/builder/src/features/contact-filter/`. Backend query
builder: `packages/database/src/queries/contact-filter/` (`@chatbotx.io/database/queries`),
shared by the builder and the worker. Fields are defined once in
`CONTACT_FILTER_FIELD_DEFINITIONS` (`schema/definitions.ts`), which generates both the Zod
condition schema and the UI config. Operator rules live in two places that must stay in sync.

## Adding a new filter field

1. **Enum** — add the field key to `contactFilterFields` in
   `packages/database/src/partials/contact.ts`.
2. **Definition** — add one entry to `CONTACT_FILTER_FIELD_DEFINITIONS`
   (`schema/definitions.ts`) with `schemaKind`
   (`boolean|text|multiSelect|select|datetime|number`) and `optionSource`
   (`none|languages|countries|continents|gender|contactSources|channels|inboxes|tags|flows|flowNodes|…`).
   This one entry auto-generates **both** the Zod condition schema and the UI config.
3. **Operator rules — TWO places (CRITICAL, must match):**
   - Zod validation: `STATIC_OPERATOR_RULES` in `schema/static-field-filter.ts`
   - UI enablement: `staticFieldRules` in `components/static-field-filter-config.ts`
4. **Backend SQL** — add a `case` to `buildConditionWhere`
   (`packages/database/src/queries/contact-filter/index.ts`; it takes
   `(condition, context)`). Without it the field silently produces **no condition**
   (the `default: return {}` branch).
   **Channel identifier fields** (WhatsApp ID, BSUID, PSID, IGSID, ...) are not added
   by hand: they come from the registry in `packages/utils/src/contact-identifier.ts`.
   To add one:
   - add an entry to `CHANNEL_CONTACT_IDENTITIES` (label key, normalization, `example`,
     `filterField`; `freeText` for ids the sender chooses; `revealsPhoneNumber` and
     `excludesSourceUserIdKeyedRows` where they apply) and the field's literal to
     `contactIdentifierFilterFields`;
   - add the label key to the `ContactIdentityLabelKey` union and to `en.json` and every
     locale file when it is new (`fields.channelIdentity.*`).
   The rest derives from the registry: `contactFilterFields` spreads the enum,
   `buildConditionWhere` dispatches to `buildContactIdentifierWhere`
   (`queries/contact-filter/contact-identifier.ts`), `getExactMatchField` drives the
   Zod rules, the UI operator rules, the paste box and discovery, and
   `EMAIL_PHONE_FILTER_FIELDS` derives phone-revealing ids from `revealsPhoneNumber`.
   A member without email/phone permission cannot filter on those fields (nor on `phoneWasVerified`,
   `optedInForSms` or a phone-revealing id): reads prune them (`pruneEmailPhoneFilterConditions`, so the
   status of a phone cannot be probed) and broadcast writes refuse them (`usesRestrictedFields`).
   The picker group is generated too: a channel's ids get a group named after the
   channel (heading `fields.<channel>.label`; Instagram's join the existing Instagram
   group in `contact-filter-config.ts`), so a new channel needs no picker edit.
5. **Options / group** (if not `none`) — wire the option source in
   `use-contact-filter-configs.ts` / `contact-filter-config.ts`; group is assigned
   by `getContactFilterFieldGroup`.

## CRITICAL invariants

- **Condition groups nest one level** — a `conditions` entry is a condition or
  `{ type: "group", operator, conditions[] }`. Count and emptiness checks use the leaf helpers
  (`countContactFilterLeafConditions` in the builder, `countContactFilterConditions` /
  `flattenContactFilterConditions` / `isContactFilterGroup` in `@chatbotx.io/database/queries`),
  never `conditions.length`; an empty group compiles to no predicate. The flow Condition step
  passes `allowGroups={false}` because `conditionCaseSchema` in `packages/flow-config` is flat.
- **Flow position fields** (`currentFlow`, `currentFlowNode`, `currentNodeMinutesAgo`) evaluate
  the contact's latest position (`queries/contact-filter/flow-position.ts`); malformed values
  fail closed.
- **Two operator-rule sources must stay in sync** — `STATIC_OPERATOR_RULES` (Zod)
  and `staticFieldRules` (UI). Editing one without the other lets the UI offer an
  operator Zod rejects, or vice-versa.
- **NULL / negation three-valued logic** — negative and "is empty" operators must
  also match rows where the value is NULL/absent (SQL `NOT (x = y)` drops NULLs).
  Preserve these:
  - `COLUMN_NEGATION_OPERATORS` (`ne`, `notIn`, `notContains`) ⇒
    `{ OR: [condition, { [col]: { isNull: true } }] }`.
  - date `ne` ⇒ `(col < dayStart OR col >= dayEnd OR col IS NULL)`.
  - relation `isEmpty` ⇒ `NOT EXISTS`; custom-field negation ⇒ `NEGATION_TO_POSITIVE`
    + negated EXISTS.
  (This is the fix behind commit *"correct contact filter results for negative and
  empty conditions"* — do not regress it.)
- **Relation fields render as correlated `RAW` EXISTS** — `tags`, `source`,
  `currentChannel`, `inbox` go through `RELATION_SET_FILTERS` + `buildRelationSetWhere`.
  `relationsFilterToSQL` does **not** understand nested relation filter fields, so
  relation conditions must be `RAW` EXISTS subqueries correlated on the contact id.
- **No forced/default-condition injection** — there is no mechanism to seed a
  hidden condition into a user's filter. Even with groups, injecting a forced condition would force resolving AND-vs-OR against the
  user's own `operator`. **Enforce cross-cutting audience constraints in the
  backend query instead**, keyed off context — e.g. the broadcast 24h messaging
  window keys off `broadcast.subaction` in the worker (see below), never a filter
  param.
- **`excludeFields` is UI hiding only** — `ContactFilter` / `ContactFilterDialog` /
  `ContactListFilterPanel` take `excludeFields?: ContactFilterField[]`, which hides the field
  and prunes existing conditions (`pruneExcludedConditions`). For enforcement (runtime-only
  fields) use `surfaces: ["flowCondition"]` instead; broadcast constraints live in the
  backend query.

## Common mistakes

- Adding a field to `CONTACT_FILTER_FIELD_DEFINITIONS` but not implementing its
  `buildConditionWhere` case → filter silently no-ops.
- Updating operators in only one of the two rule sources.
- Writing a negative/empty operator that drops NULL rows (breaks three-valued logic).
- Trying to inject a forced/default condition into a user filter — put the
  constraint in the query instead.
- Using `filter.conditions.length` as "number of conditions" — it counts a
  group (even an empty one) as 1; use the leaf-count helpers.
- Nesting groups deeper than one level — the Zod schema rejects it.

## Checklist for a filter change

- [ ] Field key in `contactFilterFields` enum
- [ ] Entry in `CONTACT_FILTER_FIELD_DEFINITIONS`
- [ ] Operator rules updated in **both** `STATIC_OPERATOR_RULES` and `staticFieldRules`
- [ ] `buildConditionWhere` case implemented (with NULL/negation handling)
- [ ] Option source + group wired (if `optionSource !== "none"`)
- [ ] If the option source's values are workspace entity ids, register it in `FILTER_VALUE_LABEL_SOURCES` (`lib/filter-value-labels.ts`) and the id lookup (`resolveContactFilterValueLabels`) so read-only labels show names / "Unknown" instead of raw ids
- [ ] Tests: `apps/builder/__tests__/contact-filter-*.test.ts` and
      `packages/database/__tests__/contact-filter.test.ts`
- [ ] `pnpm lint` + `check-types` for `builder` and `@chatbotx.io/database`

## References

- [references/architecture-and-file-map.md](references/architecture-and-file-map.md) — read for the field pipeline diagram, filter shape, backend file map with line anchors, `applyContactFilter`/`buildContactWhere` details, and where filters are applied for lists.
- [references/activity-and-pipeline-filters.md](references/activity-and-pipeline-filters.md) — read when touching activity-backed fields (Executed Flow, Keywords, emails, ads) or the `pipelineItem` filter.
- [references/surfaces-and-audience.md](references/surfaces-and-audience.md) — read for `surfaces`, `excludeFields` details, the broadcast policy, the shared 24h window predicate, and consumers.
