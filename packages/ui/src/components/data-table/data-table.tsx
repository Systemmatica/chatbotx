import {
  flexRender,
  type Row,
  type Table as TanstackTable,
} from "@tanstack/react-table"
import * as React from "react"

import {
  type DataTableLabels,
  useDataTableLabels,
} from "@chatbotx.io/ui/components/data-table/data-table-labels"
import { DataTablePagination } from "@chatbotx.io/ui/components/data-table/data-table-pagination"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@chatbotx.io/ui/components/ui/table"
import { useUiLabels } from "@chatbotx.io/ui/components/ui-labels"
import { getCommonPinningStyles } from "@chatbotx.io/ui/lib/data-table"
import { cn } from "@chatbotx.io/ui/lib/utils"

/**
 * Pinned cells need an opaque surface so scrolled columns do not show through,
 * and they repaint the row's hover/selected tint themselves because that tint
 * lives on the `<tr>` underneath the opaque cell.
 */
const PINNED_CELL_CLASS_NAME =
  "bg-background [tr:hover>&]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--background))] [tr[data-state=selected]>&]:bg-muted"

/** A collapsible section of rows (grouping); a row may be in several. */
export interface DataTableRowGroup<TData> {
  id: string
  /** Content of the full-width group header row (label, count, toggle). */
  header: React.ReactNode
  rows: Row<TData>[]
  collapsed?: boolean
}

interface DataTableProps<TData> extends React.ComponentProps<"div"> {
  table: TanstackTable<TData>
  actionBar?: React.ReactNode
  labels?: DataTableLabels
  /**
   * Renders one row as a card for narrow viewports.
   *
   * When supplied, the card list replaces the table below `md` and the table
   * takes over from `md` up — a wide table reduced to horizontal scrolling is
   * readable but miserable to work through on a phone. Toolbar and pagination
   * are shared by both.
   *
   * The switch is CSS, not a media-query hook, so the correct layout is present
   * in the first paint instead of flipping after hydration. Both trees are in
   * the DOM, which is why this is opt-in: pay the duplication only where the
   * card view earns it.
   */
  mobileCard?: (row: Row<TData>) => React.ReactNode
  /**
   * Called on a click anywhere in a row (e.g. open a side peek). Rows get a
   * pointer cursor; the handler decides which inner targets to ignore.
   */
  onRowClick?: (row: Row<TData>, event: React.MouseEvent<HTMLElement>) => void
  /** Highlights a row (e.g. the one open in a side peek). */
  isRowActive?: (row: Row<TData>) => boolean
  /** Renders the rows in these groups instead of the plain row model. */
  rowGroups?: DataTableRowGroup<TData>[]
}

export function DataTable<TData>({
  table,
  actionBar,
  labels: labelOverrides,
  mobileCard,
  onRowClick,
  isRowActive,
  rowGroups,
  children,
  className,
  ...props
}: DataTableProps<TData>) {
  const rows = table.getRowModel().rows
  const labels = useDataTableLabels(labelOverrides)
  const contextLabels = useUiLabels()
  const noResults =
    labels.noResults ?? contextLabels.noResults ?? "No results."
  const columnCount = table.getVisibleLeafColumns().length
  const renderRow = (row: Row<TData>, key: string) => (
                <TableRow
      key={key}
      data-state={row.getIsSelected() && "selected"}
      data-active={isRowActive?.(row) ? "true" : undefined}
      className={cn(
        onRowClick && "cursor-pointer",
        "data-[active=true]:bg-muted",
      )}
      onClick={onRowClick ? (event) => onRowClick(row, event) : undefined}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      className={cn(
                        cell.column.getIsPinned() && PINNED_CELL_CLASS_NAME,
                      )}
                      key={cell.id}
                      style={{
                        ...getCommonPinningStyles({
                          column: cell.column,
                          withBackground: false,
                        }),
                        width:
                          cell.column.columnDef.size === undefined
                            ? undefined
                            : cell.column.getSize(),
                      }}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
  )

  return (
    <div
      className={cn("flex w-full flex-col gap-2.5 overflow-auto", className)}
      {...props}
    >
      {children}
      {mobileCard && (
        <div
          className="flex flex-col gap-2 md:hidden"
          data-slot="data-table-cards"
        >
          {rows.length ? (
            rows.map((row) => (
              <div
                data-slot="data-table-card"
                data-state={row.getIsSelected() && "selected"}
                key={row.id}
              >
                {mobileCard(row)}
              </div>
            ))
          ) : (
            <div className="rounded-md border p-6 text-center">{noResults}</div>
          )}
        </div>
      )}
      <div
        className={cn(
          "overflow-x-auto rounded-md border",
          mobileCard && "hidden md:block",
        )}
      >
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead
                    className={cn(
                      header.column.getIsPinned() && PINNED_CELL_CLASS_NAME,
                    )}
                    key={header.id}
                    colSpan={header.colSpan}
                    style={{
                      ...getCommonPinningStyles({
                        column: header.column,
                        withBackground: false,
                      }),
                      width:
                        header.column.columnDef.size === undefined
                          ? undefined
                          : header.getSize(),
                    }}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rowGroups && rowGroups.length > 0 ? (
              rowGroups.map((group) => (
                <React.Fragment key={group.id}>
                  <TableRow
                    className="bg-muted/40 hover:bg-muted/40"
                    data-group-header=""
                  >
                    <TableCell className="py-1.5" colSpan={columnCount}>
                      {group.header}
                    </TableCell>
                  </TableRow>
                  {group.collapsed
                    ? null
                    : group.rows.map((row) =>
                        renderRow(row, `${group.id}:${row.id}`),
                      )}
                </React.Fragment>
              ))
            ) : rows.length ? (
              rows.map((row) => renderRow(row, row.id))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={table.getAllColumns().length}
                  className="h-24 text-center"
                >
                  {noResults}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="flex flex-col gap-2.5">
        <DataTablePagination labels={labels} table={table} />
        {actionBar &&
          table.getFilteredSelectedRowModel().rows.length > 0 &&
          actionBar}
      </div>
    </div>
  )
}
