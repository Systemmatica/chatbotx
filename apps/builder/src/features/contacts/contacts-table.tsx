"use client"

import type { ChannelType } from "@chatbotx.io/database/partials"
import { EMAIL_PHONE_FILTER_FIELDS } from "@chatbotx.io/database/queries/contact-filter/permission"
import { DataTable } from "@chatbotx.io/ui/components/data-table/data-table"
import { DataTableColumnHeader } from "@chatbotx.io/ui/components/data-table/data-table-column-header"
import { DataTableSkeleton } from "@chatbotx.io/ui/components/data-table/data-table-skeleton"
import { DataTableToolbar } from "@chatbotx.io/ui/components/data-table/data-table-toolbar"
import { Button } from "@chatbotx.io/ui/components/ui/button"
import { Checkbox } from "@chatbotx.io/ui/components/ui/checkbox"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@chatbotx.io/ui/components/ui/tooltip"
import { useDataTable } from "@chatbotx.io/ui/hooks/use-data-table"
import {
  formatCustomFieldValueInTimeZone,
  isTemporalCustomFieldType,
} from "@chatbotx.io/utils/datetime"
import { useQueryClient } from "@tanstack/react-query"
import type { Column, ColumnDef, Row } from "@tanstack/react-table"
import { format } from "date-fns"
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react"
import { useSearchParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { parseAsString, useQueryState } from "nuqs"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { LabelChip, LabelChipList } from "@/components/labels/label-chip"
import { RelativeTime } from "@/components/relative-time"
import {
  type ContactFilterCriteria,
  ContactListFilterButton,
  ContactListFilterPanel,
  useContactFilterQueryState,
} from "@/features/contact-filter"
import { getBrowserTimezone } from "@/features/contact-filter/lib/timezone"
import { ContactGroupByMenu } from "@/features/contact-views/components/contact-group-by-menu"
import { ContactViewTabs } from "@/features/contact-views/components/contact-view-tabs"
import {
  buildGroupingContext,
  useCollapsedGroups,
  useGroupCounts,
  useGroupingSources,
} from "@/features/contact-views/hooks/use-contact-grouping"
import { useContactViews } from "@/features/contact-views/hooks/use-contact-views"
import {
  EMPTY_GROUP_KEY,
  groupRows,
  visibleRowIds,
} from "@/features/contact-views/lib/grouping"
import {
  CONTACT_VIEW_PARAM,
  type ContactTableViewState,
  isViewStateDirty,
  toSavedViewConfig,
  toTableViewState,
} from "@/features/contact-views/lib/view-state"
import {
  type ContactViewGroupBy,
  resolveContactViewConfig,
} from "@/features/contact-views/schemas/config"
import type { ContactViewResource } from "@/features/contact-views/schemas/resource"
import { useVisibleInterval } from "@/hooks/use-visible-interval"
import { orpc } from "@/lib/orpc/query"
import { resolveCustomFieldIcon } from "../custom-fields/lib/custom-field-icons"
import { useCustomFields } from "../custom-fields/provider/custom-field-hook"
import type { CustomFieldResource } from "../custom-fields/schema/resource"
import { getUserName } from "../users/schema/resource"
import {
  type ColumnOption,
  ContactColumnsMenu,
} from "./components/contact-columns-menu"
import { ContactNameCell } from "./components/contact-name-cell"
import { ContactPeek } from "./components/contact-peek"
import { CustomFieldCell } from "./components/custom-field-cell"
import { CONTACTS_DEFAULT_PER_PAGE } from "./constants"
import { ContactListAction } from "./contacts-list-action"
import { useContactPeek } from "./hooks/use-contact-peek"
import { useContacts } from "./hooks/use-contacts"
import { getContactsListInput } from "./lib/contact-list-input"
import {
  BASE_HIDEABLE_COLUMNS,
  buildColumnVisibility,
  customFieldColumnId,
  getRowCustomFieldValue,
  patchRowCustomField,
} from "./lib/custom-field-columns"
import {
  CONTACT_PEEK_PARAM,
  isInteractiveClickTarget,
} from "./lib/peek-navigation"
import {
  getSingleTagFilterId,
  TAG_RECEIVED_AT_COLUMN_ID,
} from "./lib/tag-received-at"
import type { ExportContactsFilter } from "./schema/action"
import type { ContactTableRow } from "./schema/query"
import { getLatestContactLastReadAt } from "./utils"

/**
 * One contact rendered as a card, for the narrow-viewport view of the table.
 *
 * Only the fields worth a phone's width survive: identity, who owns the
 * conversation, and when the contact arrived. Source and last-read stay in the
 * table, which takes over from `md` up. Every label is a key the table columns
 * already use, so the card adds no translation surface.
 */
function ContactCard({
  row,
  workspaceId,
}: {
  row: Row<ContactTableRow>
  workspaceId: string
}) {
  const t = useTranslations()
  const contact = row.original

  return (
    <div className="flex items-start gap-3 rounded-md border p-3">
      <Checkbox
        aria-label={t("actions.selectRow")}
        checked={row.getIsSelected()}
        className="mt-1 shrink-0"
        onCheckedChange={(value) => row.toggleSelected(Boolean(value))}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <ContactNameCell contact={contact} workspaceId={workspaceId} />
        <dl className="flex flex-col gap-1 text-muted-foreground text-xs">
          <div className="flex items-baseline justify-between gap-3">
            <dt>{t("fields.assignee.label")}</dt>
            <dd className="truncate text-foreground">
              {getUserName(
                contact.conversation?.assignedUser,
                t("assignAdmin.unAssigned"),
              )}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt>{t("fields.createdAt.label")}</dt>
            <dd className="text-foreground">
              {format(contact.createdAt, "yyyy/MM/dd")}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  )
}

const MAX_VISIBLE_TAGS = 3
const NO_CUSTOM_FIELDS: CustomFieldResource[] = []
const NO_VIEWS: ContactViewResource[] = []
const NO_ROWS: ContactTableRow[] = []

function ContactTagsCell({
  tags,
}: {
  tags: { id: string; name: string; color: string | null }[]
}) {
  if (tags.length === 0) {
    return null
  }
  const hidden = tags.length - MAX_VISIBLE_TAGS
  return (
    <LabelChipList className="max-w-64">
      {tags.slice(0, MAX_VISIBLE_TAGS).map((tag) => (
        <LabelChip color={tag.color} key={tag.id} name={tag.name} />
      ))}
      {hidden > 0 ? (
        <span
          className="text-muted-foreground text-xs"
          title={tags
            .slice(MAX_VISIBLE_TAGS)
            .map((tag) => tag.name)
            .join(", ")}
        >
          +{hidden}
        </span>
      ) : null}
    </LabelChipList>
  )
}

function CustomFieldHeader({ field }: { field: CustomFieldResource }) {
  const Icon = resolveCustomFieldIcon(field)
  return (
    <span className="inline-flex max-w-48 items-center gap-1.5">
      <Icon className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="truncate">{field.name}</span>
    </span>
  )
}

type ContactsTableProps = {
  canViewEmailAndPhone?: boolean
  /** Members limited to assigned contacts use views but cannot edit them. */
  canManageViews?: boolean
  initialViews?: ContactViewResource[]
  /** Whether "Sync with AhaChat" is offered (the operator configured it). */
  showContactSync?: boolean
  workspaceId: string
}

export function ContactsTable({
  canViewEmailAndPhone = true,
  canManageViews = false,
  initialViews = NO_VIEWS,
  showContactSync = false,
  workspaceId,
}: ContactsTableProps) {
  const t = useTranslations()
  const formatter = useFormatter()
  const searchParams = useSearchParams()
  // The peek and view params only switch UI state (the view's filter and
  // sort are applied separately): they must not rebuild the list request.
  const searchParamsKey = useMemo(() => {
    const params = new URLSearchParams(searchParams.toString())
    params.delete(CONTACT_PEEK_PARAM)
    params.delete(CONTACT_VIEW_PARAM)
    return params.toString()
  }, [searchParams])
  const { contactId: peekContactId, openContact } = useContactPeek()
  const [activeViewId, setActiveViewId] = useQueryState(
    CONTACT_VIEW_PARAM,
    parseAsString.withOptions({ history: "replace", scroll: false }),
  )
  // A link may carry only `?view=<id>`: nothing is asked until the view's
  // filter is applied, so the unfiltered list never flashes.
  const [awaitingLinkedView, setAwaitingLinkedView] = useState(() =>
    initialViews.some((view) => view.id === activeViewId),
  )
  const {
    filter: contactFilter,
    setFilter: setContactFilter,
    invalidQueryFilter,
    removeInvalidQueryFilter,
    isActive: isContactFilterActive,
  } = useContactFilterQueryState()
  // The URL page the user was on when the filter last changed. Until the
  // throttled `?page=` reset lands, that stale page is forced to 1 so the new
  // filter never fetches (or renders) an out-of-range page.
  const [filterChangedOnPage, setFilterChangedOnPage] = useState<number | null>(
    null,
  )
  const [showContactFilterPanel, setShowContactFilterPanel] = useState(
    isContactFilterActive,
  )
  const excludedFilterFields = useMemo(
    () => (canViewEmailAndPhone ? [] : [...EMAIL_PHONE_FILTER_FIELDS]),
    [canViewEmailAndPhone],
  )

  const searchParamsRecord = useMemo(
    () => Object.fromEntries(new URLSearchParams(searchParamsKey).entries()),
    [searchParamsKey],
  )
  const urlListInput = useMemo(
    () => getContactsListInput(workspaceId, searchParamsRecord, contactFilter),
    [contactFilter, searchParamsRecord, workspaceId],
  )
  if (
    filterChangedOnPage !== null &&
    urlListInput.page !== filterChangedOnPage
  ) {
    setFilterChangedOnPage(null)
  }
  const listContactsInput =
    urlListInput.page === filterChangedOnPage
      ? { ...urlListInput, page: 1 }
      : urlListInput
  const keyword = listContactsInput.keyword
  // A link filter that could not be read matches nobody: nothing is asked.
  const isListEnabled = !(invalidQueryFilter || awaitingLinkedView)
  const contactsQuery = useContacts(listContactsInput, isListEnabled)
  const contactsResponse = invalidQueryFilter ? undefined : contactsQuery.data
  const tableData = contactsResponse?.data ?? NO_ROWS
  const tablePageCount = contactsResponse?.pageCount ?? 0
  const tableTotalCount = contactsResponse?.totalCount ?? 0
  const tableTotalCountCapped = contactsResponse?.totalCountCapped ?? false

  const customFields = useCustomFields(workspaceId).data ?? NO_CUSTOM_FIELDS
  const queryClient = useQueryClient()
  const busyCellsRef = useRef(0)
  // A refresh started before an edit must not overwrite it, and none starts
  // while a cell is edited or saved.
  const trackCellBusy = useCallback(
    (busy: boolean) => {
      busyCellsRef.current += busy ? 1 : -1
      if (busy) {
        queryClient.cancelQueries({
          queryKey: orpc.contactsAPIs.listContactsByPOSTAuthenticatedAPI.key(),
        })
      }
    },
    [queryClient],
  )
  // Optimistic inline edits (and their rollback) patch the loaded pages.
  const updateRowCustomField = useCallback(
    (contactId: string, customFieldId: string, value: string | null) => {
      queryClient.setQueriesData<{ data: ContactTableRow[] }>(
        {
          queryKey: orpc.contactsAPIs.listContactsByPOSTAuthenticatedAPI.key(),
        },
        (page) =>
          page && {
            ...page,
            data: patchRowCustomField(
              page.data,
              contactId,
              customFieldId,
              value,
            ),
          },
      )
    },
    [queryClient],
  )
  // Background refresh of the shown page (new contacts, fields and tags set
  // by flows). Query structural sharing keeps unchanged rows' identity.
  useVisibleInterval(
    () => (busyCellsRef.current > 0 ? undefined : contactsQuery.refetch()),
    undefined,
    { enabled: isListEnabled },
  )

  useEffect(() => {
    if (isContactFilterActive) {
      setShowContactFilterPanel(true)
    }
  }, [isContactFilterActive])

  const exportFilter = useMemo<ExportContactsFilter>(
    () => ({ keyword, contactFilter: listContactsInput.contactFilter }),
    [keyword, listContactsInput.contactFilter],
  )
  const totalCountDisplay = formatter.number(tableTotalCount)
  const totalCountLabel = tableTotalCountCapped
    ? t("contacts.countCapped", { count: totalCountDisplay })
    : t("contacts.countExact", { count: totalCountDisplay })

  // Filtered by exactly one tag (e.g. a lead magnet's "show contacts"): the
  // server then returns when each contact got that tag.
  const showTagReceivedAt =
    isContactFilterActive && getSingleTagFilterId(contactFilter) !== null

  const columns = useMemo<ColumnDef<ContactTableRow>[]>(
    () => [
      {
        id: "select",
        header: ({ table: innerTable }) => (
          <Checkbox
            aria-label={t("actions.selectAll")}
            checked={innerTable.getIsAllPageRowsSelected()}
            indeterminate={innerTable.getIsSomePageRowsSelected()}
            onCheckedChange={(value) =>
              innerTable.toggleAllPageRowsSelected(Boolean(value))
            }
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            aria-label={t("actions.selectRow")}
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(Boolean(value))}
          />
        ),
        size: 32,
        enableSorting: false,
        enableHiding: false,
      },
      {
        id: "fullName",
        accessorKey: "fullName",
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("fields.name.label")}
          />
        ),
        cell: ({ row }) => (
          <ContactNameCell
            avatarClassName="size-9"
            channel={
              row.original.contactInboxes?.[0]?.channel as
                | ChannelType
                | undefined
            }
            contact={row.original}
            conversationId={row.original.conversation?.id}
            linkAvatarOnly
            workspaceId={workspaceId}
          />
        ),
        meta: {
          label: t("fields.name.label"),
          placeholder: t("fields.name.placeholder"),
          variant: "text",
          // The column id ("fullName") matches the DB column so sorting
          // works directly, but the filter must persist under the server's
          // "keyword" query param — it searches name, email, and phone, not
          // just fullName.
          filterKey: "keyword",
        },
        enableColumnFilter: true,
        enableHiding: false,
      },
      {
        accessorKey: "source",
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("fields.source.label")}
          />
        ),
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            {[
              ...new Set(
                row.original.contactInboxes?.map(
                  (contactInbox) => contactInbox.source,
                ) ?? [],
              ),
            ].map((source) => {
              const labelKey = `condition.sources.${source}` as const
              return (
                <span key={source}>
                  {t.has(labelKey) ? t(labelKey) : source}
                </span>
              )
            })}
          </div>
        ),
        enableSorting: false,
        meta: {
          label: t("fields.source.label"),
        },
      },
      {
        id: "tags",
        header: ({ column }: { column: Column<ContactTableRow, unknown> }) => (
          <DataTableColumnHeader
            column={column}
            title={t("fields.tags.label")}
          />
        ),
        cell: ({ row }) => <ContactTagsCell tags={row.original.tags ?? []} />,
        enableSorting: false,
        meta: {
          label: t("fields.tags.label"),
        },
      },
      {
        accessorKey: "assignee",
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("fields.assignee.label")}
          />
        ),
        cell: ({ row }) => (
          <Tooltip>
            <TooltipTrigger
              render={
                <div className="inline-block max-w-[200px] truncate">
                  {getUserName(
                    row.original.conversation?.assignedUser,
                    t("assignAdmin.unAssigned"),
                  )}
                </div>
              }
            />
            <TooltipContent>
              {getUserName(
                row.original.conversation?.assignedUser,
                t("assignAdmin.unAssigned"),
              )}
            </TooltipContent>
          </Tooltip>
        ),
        meta: {
          label: t("fields.assignee.label"),
        },
        enableSorting: false,
      },
      {
        id: "lastReadAt",
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("fields.lastRead.label")}
          />
        ),
        cell: ({ row }) => {
          const lastReadAt = getLatestContactLastReadAt(
            row.original.contactInboxes,
          )

          return (
            <div>{lastReadAt ? <RelativeTime value={lastReadAt} /> : null}</div>
          )
        },
        meta: {
          label: t("fields.lastRead.label"),
        },
        enableSorting: false,
      },
      ...(showTagReceivedAt
        ? [
            {
              id: TAG_RECEIVED_AT_COLUMN_ID,
              accessorFn: (row) => row.tagReceivedAt ?? null,
              header: ({ column }) => (
                <DataTableColumnHeader
                  column={column}
                  title={t("contacts.tagReceivedAt")}
                />
              ),
              cell: ({ row }) =>
                row.original.tagReceivedAt
                  ? format(row.original.tagReceivedAt, "yyyy/MM/dd HH:mm")
                  : null,
              meta: {
                label: t("contacts.tagReceivedAt"),
              },
              enableSorting: true,
              enableHiding: false,
            } satisfies ColumnDef<ContactTableRow>,
          ]
        : []),
      {
        accessorKey: "createdAt",
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t("fields.createdAt.label")}
          />
        ),
        cell: ({ row }) => format(row.original.createdAt, "yyyy/MM/dd"),
        meta: {
          label: t("fields.createdAt.label"),
        },
        enableSorting: true,
      },
      ...customFields.map(
        (field) =>
          ({
            id: customFieldColumnId(field.id),
            accessorFn: (row) => getRowCustomFieldValue(row, field.id),
            header: () => <CustomFieldHeader field={field} />,
            cell: ({ row }) => (
              <CustomFieldCell
                contactId={row.original.id}
                customFieldId={field.id}
                onBusyChange={trackCellBusy}
                onLocalChange={(value) =>
                  updateRowCustomField(row.original.id, field.id, value)
                }
                type={field.type}
                value={getRowCustomFieldValue(row.original, field.id)}
                workspaceId={workspaceId}
              />
            ),
            meta: { label: field.name },
            enableSorting: false,
          }) satisfies ColumnDef<ContactTableRow>,
      ),
    ],
    [
      workspaceId,
      t,
      showTagReceivedAt,
      customFields,
      updateRowCustomField,
      trackCellBusy,
    ],
  )

  const { table } = useDataTable({
    data: tableData,
    columns,
    pageCount: tablePageCount,
    initialState: {
      pagination: {
        pageIndex: 0,
        pageSize: CONTACTS_DEFAULT_PER_PAGE,
      },
      sorting: [{ id: "createdAt", desc: true }],
      columnPinning: { right: ["actions"] },
    },
    getRowId: (originalRow) => originalRow.id,
    shallow: true,
    clearOnDefault: true,
  })

  const handleContactFilterChange = useCallback(
    (next: ContactFilterCriteria) => {
      if (urlListInput.page !== 1) {
        setFilterChangedOnPage(urlListInput.page)
        table.setPageIndex(0)
      }
      setContactFilter(next)
    },
    [setContactFilter, table, urlListInput.page],
  )

  // ── Saved views ─────────────────────────────────────────────────────
  const contactViews = useContactViews(workspaceId, initialViews)
  const activeView =
    contactViews.views.find((view) => view.id === activeViewId) ?? null
  const expectedViewState = useMemo(
    () =>
      toTableViewState(
        activeView ? resolveContactViewConfig(activeView.config) : null,
      ),
    [activeView],
  )
  const [visibleColumns, setVisibleColumns] = useState<readonly string[]>(
    expectedViewState.visibleColumns,
  )
  const [groupBy, setGroupBy] = useState<ContactViewGroupBy | null>(
    expectedViewState.groupBy,
  )
  const sorting = table.getState().sorting
  const currentViewState = useMemo<ContactTableViewState>(
    () => ({
      filter: contactFilter,
      sort: sorting,
      visibleColumns,
      groupBy,
    }),
    [contactFilter, sorting, visibleColumns, groupBy],
  )
  const viewDirty = isViewStateDirty(expectedViewState, currentViewState)
  const baseColumnOptions = useMemo<ColumnOption[]>(
    () => [
      { id: "source", label: t("fields.source.label") },
      { id: "assignee", label: t("fields.assignee.label") },
      { id: "lastReadAt", label: t("fields.lastRead.label") },
      { id: "createdAt", label: t("fields.createdAt.label") },
    ],
    [t],
  )
  const customFieldColumnOptions = useMemo<ColumnOption[]>(
    () =>
      customFields.map((field) => ({
        id: customFieldColumnId(field.id),
        label: field.name,
      })),
    [customFields],
  )
  useEffect(() => {
    table.setColumnVisibility(
      buildColumnVisibility(
        [
          ...BASE_HIDEABLE_COLUMNS,
          ...customFieldColumnOptions.map((column) => column.id),
        ],
        visibleColumns,
      ),
    )
  }, [table, visibleColumns, customFieldColumnOptions])

  const applyViewState = useCallback(
    (state: ContactTableViewState) => {
      handleContactFilterChange(state.filter)
      table.setSorting(state.sort)
      setVisibleColumns(state.visibleColumns)
      setGroupBy(state.groupBy)
    },
    [handleContactFilterChange, table],
  )

  const selectView = useCallback(
    (viewId: string | null) => {
      const view = contactViews.views.find((item) => item.id === viewId)
      setActiveViewId(view ? view.id : null)
      applyViewState(
        toTableViewState(view ? resolveContactViewConfig(view.config) : null),
      )
    },
    [applyViewState, contactViews.views, setActiveViewId],
  )

  // Opened from a link: apply the view's filter and sort once (explicit URL
  // params still win). A link to a view that no longer exists falls back to
  // "All".
  const didApplyLinkedViewRef = useRef(false)
  useEffect(() => {
    if (didApplyLinkedViewRef.current) {
      return
    }
    didApplyLinkedViewRef.current = true
    if (activeViewId && !activeView) {
      setActiveViewId(null)
    }
    if (activeView) {
      if (!searchParams.has("contactFilter")) {
        setContactFilter(expectedViewState.filter)
      }
      if (!searchParams.has("sort")) {
        table.setSorting(expectedViewState.sort)
      }
    }
    setAwaitingLinkedView(false)
  }, [
    activeView,
    activeViewId,
    expectedViewState,
    searchParams,
    setActiveViewId,
    setContactFilter,
    table,
  ])

  // ── Grouping ─────────────────────────────────────────────────────────
  const [groupMenuOpened, setGroupMenuOpened] = useState(false)
  const groupingSources = useGroupingSources(
    workspaceId,
    groupMenuOpened || groupBy !== null,
  )
  const groupingContext = useMemo(
    () => buildGroupingContext(groupBy, groupingSources),
    [groupBy, groupingSources],
  )
  const groupCounts = useGroupCounts({
    workspaceId,
    groupBy,
    contactFilter: listContactsInput.contactFilter,
    keyword,
  })
  const { collapsed: collapsedGroups, toggle: toggleGroup } =
    useCollapsedGroups({
      workspaceId,
      viewId: activeView?.id ?? null,
      groupBy,
    })
  const groups = useMemo(
    () => (groupBy ? groupRows(tableData, groupBy, groupingContext) : null),
    [groupBy, groupingContext, tableData],
  )
  const groupingLabel = useMemo(() => {
    switch (groupBy?.kind) {
      case "leadMagnet":
        return t("contactViews.grouping.leadMagnet")
      case "stage":
        return (
          groupingSources.boards.find((board) => board.id === groupBy.boardId)
            ?.name ?? t("contactViews.grouping.stage")
        )
      case "customField":
        return (
          customFields.find((field) => field.id === groupBy.customFieldId)
            ?.name ?? null
        )
      default:
        return null
    }
  }, [groupBy, groupingSources.boards, customFields, t])
  const groupFieldType =
    groupBy?.kind === "customField"
      ? (customFields.find((field) => field.id === groupBy.customFieldId)
          ?.type ?? "shortText")
      : null

  const groupTitle = (key: string): string => {
    if (key === EMPTY_GROUP_KEY) {
      if (groupBy?.kind === "stage") {
        return t("kanban.noStatus")
      }
      return groupBy?.kind === "leadMagnet"
        ? t("contactViews.grouping.noLeadMagnet")
        : t("contactViews.grouping.empty")
    }
    if (groupBy?.kind === "leadMagnet") {
      return (
        groupingSources.leadMagnets.find((item) => item.id === key)?.name ?? key
      )
    }
    if (groupFieldType === "boolean") {
      return key === "true"
        ? t("fields.boolean.true")
        : t("fields.boolean.false")
    }
    if (groupFieldType && isTemporalCustomFieldType(groupFieldType)) {
      return formatCustomFieldValueInTimeZone(
        groupFieldType,
        key,
        getBrowserTimezone(),
      )
    }
    return key
  }

  const rowById = new Map(
    table.getRowModel().rows.map((row) => [row.original.id, row]),
  )
  const rowGroups = groups?.map((group) => {
    const total = groupCounts?.get(group.key)
    const isCollapsed = collapsedGroups.has(group.key)
    return {
      id: group.key,
      collapsed: isCollapsed,
      rows: group.rows.flatMap((contact) => {
        const row = rowById.get(contact.id)
        return row ? [row] : []
      }),
      header: (
        <button
          aria-expanded={!isCollapsed}
          className="flex w-full items-center gap-2 text-start font-medium text-sm"
          onClick={() => toggleGroup(group.key)}
          type="button"
        >
          {isCollapsed ? (
            <ChevronRightIcon className="size-4 shrink-0" />
          ) : (
            <ChevronDownIcon className="size-4 shrink-0" />
          )}
          <span className="truncate">{groupTitle(group.key)}</span>
          <span className="rounded-full bg-background px-2 text-muted-foreground text-xs">
            {formatter.number(total ?? group.rows.length)}
          </span>
          {total !== undefined && total !== group.rows.length ? (
            <span className="text-muted-foreground text-xs">
              {t("contactViews.grouping.onThisPage", {
                count: group.rows.length,
              })}
            </span>
          ) : null}
        </button>
      ),
    }
  })

  const peekContactIds = useMemo(
    () =>
      groups
        ? visibleRowIds(groups, collapsedGroups)
        : tableData.map((contact) => contact.id),
    [groups, collapsedGroups, tableData],
  )
  const chatHref = useCallback(
    (conversationId: string) =>
      `/space/${workspaceId}/inbox?conversationId=${conversationId}`,
    [workspaceId],
  )

  if (!(contactsResponse || invalidQueryFilter) && contactsQuery.isPending) {
    return <DataTableSkeleton columnCount={6} filterCount={1} rowCount={10} />
  }

  if (!contactsResponse && contactsQuery.isError) {
    return (
      <div className="flex flex-col items-start gap-3" role="alert">
        <p>{t("messages.unknownError")}</p>
        <Button onClick={() => contactsQuery.refetch()} type="button">
          {t("actions.retry")}
        </Button>
      </div>
    )
  }

  return (
    <>
      <ContactViewTabs
        activeViewId={activeView?.id ?? null}
        canManage={canManageViews}
        dirty={viewDirty}
        onCreate={async (name) => {
          const view = await contactViews.create(
            name,
            toSavedViewConfig(currentViewState),
          )
          if (view) {
            await setActiveViewId(view.id)
          }
        }}
        onDelete={async (viewId) => {
          const deleted = await contactViews.remove(viewId)
          if (deleted && viewId === activeView?.id) {
            selectView(null)
          }
        }}
        onDiscard={() => applyViewState(expectedViewState)}
        onDuplicate={async (viewId, name) => {
          const view = await contactViews.duplicate(viewId, name)
          if (view) {
            await setActiveViewId(view.id)
            applyViewState(
              toTableViewState(resolveContactViewConfig(view.config)),
            )
          }
        }}
        onMove={(viewId, direction) => {
          contactViews.move(viewId, direction)
        }}
        onRename={(viewId, name) => contactViews.update(viewId, { name })}
        onSave={async () => {
          if (activeView) {
            await contactViews.update(activeView.id, {
              config: toSavedViewConfig(currentViewState),
            })
          }
        }}
        onSelect={selectView}
        views={contactViews.views}
      />
      <DataTable
        aria-busy={contactsQuery.isFetching}
        className="[&_tbody_td]:py-3 [&_tbody_td]:text-[15px] [&_tbody_tr]:h-16"
        isRowActive={(row) => row.original.id === peekContactId}
        mobileCard={(row) => (
          <ContactCard row={row} workspaceId={workspaceId} />
        )}
        onRowClick={(row, event) => {
          if (
            isInteractiveClickTarget(event.target, event.currentTarget) ||
            window.getSelection()?.toString()
          ) {
            return
          }
          openContact(row.original.id)
        }}
        rowGroups={rowGroups}
        table={table}
      >
        {showContactFilterPanel && (
          <ContactListFilterPanel
            excludeFields={excludedFilterFields}
            filter={contactFilter}
            onFilterChange={handleContactFilterChange}
            onRemoveInvalidFilter={
              invalidQueryFilter ? removeInvalidQueryFilter : undefined
            }
          />
        )}
        {contactsQuery.isFetching ? (
          <span aria-live="polite" className="sr-only" role="status">
            {t("actions.loading")}
          </span>
        ) : null}
        <DataTableToolbar table={table}>
          <span className="whitespace-nowrap text-muted-foreground text-sm">
            {totalCountLabel}
          </span>
          <ContactListFilterButton
            active={isContactFilterActive}
            filter={contactFilter}
            onToggle={() => setShowContactFilterPanel((current) => !current)}
            open={showContactFilterPanel}
          />
          <ContactGroupByMenu
            boards={groupingSources.boards}
            customFields={customFields}
            groupBy={groupBy}
            label={groupingLabel}
            onGroupByChange={setGroupBy}
            onOpenChange={(open) => {
              if (open) {
                setGroupMenuOpened(true)
              }
            }}
          />
          <ContactColumnsMenu
            baseColumns={baseColumnOptions}
            customFieldColumns={customFieldColumnOptions}
            onVisibleColumnsChange={setVisibleColumns}
            visibleColumns={visibleColumns}
          />
          <ContactListAction
            disabled={contactsQuery.isPlaceholderData || invalidQueryFilter}
            filter={exportFilter}
            showContactSync={showContactSync}
            table={table}
            workspaceId={workspaceId}
          />
        </DataTableToolbar>
      </DataTable>
      <ContactPeek
        canViewEmailAndPhone={canViewEmailAndPhone}
        chatHref={chatHref}
        contactIds={peekContactIds}
        workspaceId={workspaceId}
      />
    </>
  )
}
