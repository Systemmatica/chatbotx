"use client"

import { Badge } from "@chatbotx.io/ui/components/ui/badge"
import { Button } from "@chatbotx.io/ui/components/ui/button"
import { cn } from "@chatbotx.io/ui/lib/utils"
import { useDroppable } from "@dnd-kit/core"
import { Loader2Icon } from "lucide-react"
import { useTranslations } from "next-intl"
import type { KanbanColumnResource } from "../schemas/resource"
import { KanbanCard, type KanbanCardDisplay } from "./kanban-card"

type KanbanColumnProps = {
  /** Enables the hover preview of the last messages on cards. */
  workspaceId?: string
  column: KanbanColumnResource
  /** Contact open in the side peek. */
  activeContactId?: string | null
  onOpenCard: (contactId: string) => void
  display: KanbanCardDisplay
  loadingMore: boolean
  onLoadMore: (columnId: string) => void
}

export function KanbanColumn({
  workspaceId,
  column,
  activeContactId,
  onOpenCard,
  display,
  loadingMore,
  onLoadMore,
}: KanbanColumnProps) {
  const t = useTranslations()
  const { setNodeRef, isOver } = useDroppable({ id: column.id })
  const title = column.isNoStatus ? t("kanban.noStatus") : column.name
  const hasMore = column.cards.length < column.total

  return (
    <section
      aria-label={title ?? undefined}
      className={cn(
        "flex max-h-full w-72 shrink-0 flex-col rounded-lg border bg-muted/40 transition-colors",
        isOver && "border-primary bg-primary/5",
      )}
      ref={setNodeRef}
    >
      <header className="flex items-center gap-2 border-b px-3 py-2">
        <span
          aria-hidden
          className="size-2.5 shrink-0 rounded-full"
          style={{
            backgroundColor: column.color ?? "var(--muted-foreground)",
          }}
        />
        <h3
          className={cn(
            "min-w-0 flex-1 truncate font-medium text-sm",
            column.isNoStatus && "text-muted-foreground",
          )}
        >
          {title}
        </h3>
        {column.outcome ? (
          <span
            className={cn(
              "shrink-0 text-xs",
              column.outcome === "won" ? "text-green-600" : "text-red-600",
            )}
            title={t(`kanban.outcome.${column.outcome}`)}
          >
            {column.outcome === "won" ? "✓" : "✕"}
          </span>
        ) : null}
        <Badge variant="secondary">{column.total}</Badge>
      </header>

      <div className="flex min-h-24 flex-1 flex-col gap-2 overflow-y-auto p-2">
        {column.cards.length === 0 ? (
          <p className="py-6 text-center text-muted-foreground text-xs">
            {t("kanban.emptyColumn")}
          </p>
        ) : (
          column.cards.map((card) => (
            <KanbanCard
              active={card.contactId === activeContactId}
              card={card}
              display={display}
              key={card.contactId}
              onOpen={onOpenCard}
              workspaceId={workspaceId}
            />
          ))
        )}
        {hasMore ? (
          <Button
            className="w-full"
            disabled={loadingMore}
            onClick={() => onLoadMore(column.id)}
            size="sm"
            type="button"
            variant="ghost"
          >
            {loadingMore ? <Loader2Icon className="animate-spin" /> : null}
            {t("kanban.loadMore")}
          </Button>
        ) : null}
      </div>
    </section>
  )
}
