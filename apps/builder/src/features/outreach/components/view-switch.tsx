"use client"

import { cn } from "@chatbotx.io/ui/lib/utils"
import {
  ChartColumnIcon,
  KanbanSquareIcon,
  MessagesSquareIcon,
  TableIcon,
} from "lucide-react"
import Link from "next/link"
import { useTranslations } from "next-intl"

/** Views of the same people: chats, Kanban board, table, and the funnel summary. */
export function ViewSwitch({
  workspaceId,
  active,
  className,
}: {
  workspaceId: string
  active: "chats" | "kanban" | "table" | "summary"
  className?: string
}) {
  const t = useTranslations("outreach.views")
  const items = [
    {
      key: "chats",
      href: `/space/${workspaceId}/inbox`,
      icon: MessagesSquareIcon,
    },
    {
      key: "kanban",
      href: `/space/${workspaceId}/kanban`,
      icon: KanbanSquareIcon,
    },
    {
      key: "table",
      href: `/space/${workspaceId}/contacts`,
      icon: TableIcon,
    },
    {
      key: "summary",
      href: `/space/${workspaceId}/outreach`,
      icon: ChartColumnIcon,
    },
  ] as const
  return (
    <nav
      aria-label={t("label")}
      className={cn("inline-flex rounded-lg bg-muted p-0.5", className)}
    >
      {items.map((item) => {
        const isActive = item.key === active
        return (
          <Link
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium text-xs transition-colors",
              isActive
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
            href={item.href}
            key={item.key}
          >
            <item.icon className="size-3.5" />
            {t(item.key)}
          </Link>
        )
      })}
    </nav>
  )
}
