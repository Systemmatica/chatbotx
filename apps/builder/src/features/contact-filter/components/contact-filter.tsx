"use client"

import type { ContactFilterField } from "@chatbotx.io/database/partials"
import { RadioGroupField } from "@chatbotx.io/ui/components/form/radio-group-field"
import { Label } from "@chatbotx.io/ui/components/ui/label"
import { useTranslations } from "next-intl"
import { useEffect, useMemo, useState } from "react"
import { useFieldArray, useFormContext, useWatch } from "react-hook-form"
import { pruneExcludedConditions } from "../lib/prune-conditions"
import { getBrowserTimezone } from "../lib/timezone"
import {
  type ContactFilterCondition,
  type ContactFilterItem,
  type ContactFilterSurface,
  isContactFilterGroupItem,
} from "../schema"
import { ContactFilterConditionEditDialog } from "./contact-filter-condition-dialog"
import { ContactFilterConditionForm } from "./contact-filter-condition-form"
import { ContactFilterConditionRow } from "./contact-filter-condition-row"
import {
  ContactFilterAddGroupButton,
  ContactFilterGroupBlock,
  createEmptyContactFilterGroup,
} from "./contact-filter-group"
import { useContactFilterConfigs } from "./use-contact-filter-configs"

type ContactFilterProps = {
  parentName: string
  excludeFields?: ContactFilterField[]
  /**
   * Fields the viewer may not see or change (a subset of `excludeFields`).
   * Conditions on them stay in the stored filter and render locked, instead of
   * being pruned: dropping them would widen the audience.
   */
  lockedFields?: ContactFilterField[]
  inboxChannel?: string
  enableVariables?: boolean
  /**
  /**
   * Show "Add group" (Notion-style and/or groups). Off by default on the flow
   * Condition step, whose persisted schema can't hold groups.
   */
  allowGroups?: boolean
  /**
   * Opt-in: also offers Bot Fields in the "Add Condition" picker. Allowlisted
   * v1 surface only — see `useContactFilterConfigs`. Defaults to false.
   */
  includeBotFields?: boolean
  /** Which surface this filter edits; defaults to the list/audience surfaces. */
  surface?: ContactFilterSurface
}

const EMPTY_EXCLUDE_FIELDS: ContactFilterField[] = []

export const ContactFilter = ({
  parentName,
  excludeFields = EMPTY_EXCLUDE_FIELDS,
  lockedFields = EMPTY_EXCLUDE_FIELDS,
  inboxChannel,
  enableVariables = false,
  allowGroups,
  includeBotFields = false,
  surface = "contacts",
}: ContactFilterProps) => {
  const t = useTranslations()
  const { control, getValues, setValue } = useFormContext()
  const { fields, append, remove, replace, update } = useFieldArray({
    control,
    name: `${parentName}.conditions`,
  })

  // Stamp the browser timezone onto the criteria so the backend interprets
  // naive date/datetime values in the user's local zone. Only set it when
  // absent, so re-opening an existing filter preserves its saved timezone.
  useEffect(() => {
    if (!getValues(`${parentName}.timezone`)) {
      setValue(`${parentName}.timezone`, getBrowserTimezone(), {
        shouldDirty: false,
      })
    }
  }, [parentName, getValues, setValue])
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const watchedConditions: ContactFilterItem[] =
    useWatch({ control, name: `${parentName}.conditions` }) ?? []

  const { configs, conditionOptions, operatorLabelByValue } =
    useContactFilterConfigs(
      inboxChannel,
      includeBotFields,
      watchedConditions,
      surface,
    )
  const lockedFieldSet = useMemo(
    () => new Set<string>(lockedFields),
    [lockedFields],
  )
  const filteredConfigs = useMemo(
    () =>
      configs.filter(
        (config) => !excludeFields.includes(config.name as ContactFilterField),
      ),
    [configs, excludeFields],
  )

  useEffect(() => {
    const conditions =
      (getValues(`${parentName}.conditions`) as
        | ContactFilterItem[]
        | undefined) ?? []
    const pruned = pruneExcludedConditions(
      conditions,
      excludeFields.filter((field) => !lockedFields.includes(field)),
    )

    if (pruned !== conditions) {
      replace(pruned)
    }
  }, [excludeFields, lockedFields, getValues, parentName, replace])

  const handleAdd = (data: ContactFilterCondition) => {
    append(data)
  }

  const editingItem =
    editingIndex === null
      ? null
      : ((fields[editingIndex] as unknown as ContactFilterItem | undefined) ??
        null)
  const editingCondition =
    editingItem && !isContactFilterGroupItem(editingItem) ? editingItem : null

  return (
    <div className="flex flex-col gap-2">
      <Label>{t("fields.contactFilter.label")}</Label>

      <RadioGroupField
        name={`${parentName}.operator`}
        options={[
          {
            label: t("fields.matchAll.label"),
            value: "and",
          },
          {
            label: t("fields.matchAny.label"),
            value: "or",
          },
        ]}
      />

      {fields.map((field, index) => {
        const item = field as unknown as ContactFilterItem
        if (isContactFilterGroupItem(item)) {
          return (
            <ContactFilterGroupBlock
              conditionOptions={conditionOptions}
              configs={configs}
              enableVariables={enableVariables}
              filteredConfigs={filteredConfigs}
              // useFieldArray adds `id` to the item; strip it so it isn't persisted.
              group={{
                type: "group",
                operator: item.operator,
                conditions: item.conditions,
              }}
              key={field.id}
              lockedFields={lockedFieldSet}
              onChange={(group) => update(index, group)}
              onRemove={() => remove(index)}
              operatorLabelByValue={operatorLabelByValue}
            />
          )
        }
        return (
          <ContactFilterConditionRow
            configs={configs}
            key={field.id}
            locked={lockedFieldSet.has(String(item.field))}
            onEdit={() => setEditingIndex(index)}
            onRemove={() => remove(index)}
            operatorLabelByValue={operatorLabelByValue}
            row={item}
          />
        )
      })}

      <ContactFilterConditionForm
        conditionOptions={conditionOptions}
        configs={filteredConfigs}
        enableVariables={enableVariables}
        onAdd={handleAdd}
      />

      {(allowGroups ?? surface !== "flowCondition") ? (
        <ContactFilterAddGroupButton
          onClick={() => append(createEmptyContactFilterGroup())}
        />
      ) : null}

      {editingCondition && editingIndex !== null ? (
        <ContactFilterConditionEditDialog
          condition={editingCondition}
          conditionOptions={conditionOptions}
          configs={filteredConfigs}
          enableVariables={enableVariables}
          key={editingIndex}
          onClose={() => setEditingIndex(null)}
          onSubmit={(data) => {
            update(editingIndex, data)
            setEditingIndex(null)
          }}
        />
      ) : null}
    </div>
  )
}
