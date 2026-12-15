"use client"

import { cn } from "@chatbotx.io/ui/lib/utils"
import {
  AlarmClockIcon,
  AlertTriangleIcon,
  CalendarCheckIcon,
  CalendarClockIcon,
  type LucideIcon,
  MoonIcon,
  PenLineIcon,
  SendIcon,
  UsersIcon,
} from "lucide-react"
import { useFormatter, useTranslations } from "next-intl"
import { LABEL_COLOR_STYLES } from "@/lib/label-colors"
import type { OutreachCardTagResource } from "../schemas"

type Look = { icon: LucideIcon; color: keyof typeof LABEL_COLOR_STYLES }

/** Our turn turns orange after a day and red after two. */
const turnColor = (days: number): Look["color"] => {
  if (days >= 2) {
    return "red"
  }
  return days >= 1 ? "orange" : "gray"
}

const look = (tag: OutreachCardTagResource): Look => {
  switch (tag.kind) {
    case "draft":
      return { icon: PenLineIcon, color: "purple" }
    case "draftStale":
      return { icon: PenLineIcon, color: "orange" }
    case "waiting":
      return { icon: SendIcon, color: "blue" }
    case "scheduled":
      return { icon: AlarmClockIcon, color: "blue" }
    case "failed":
      return { icon: AlertTriangleIcon, color: "red" }
    case "meeting":
      return { icon: UsersIcon, color: "green" }
    case "ourTurn":
      return { icon: AlarmClockIcon, color: turnColor(tag.days) }
    case "silent":
      return { icon: MoonIcon, color: tag.days >= 7 ? "red" : "yellow" }
    case "stepDue":
      return {
        icon: tag.overdue ? CalendarClockIcon : CalendarCheckIcon,
        color: tag.overdue ? "red" : "orange",
      }
    default:
      return { icon: PenLineIcon, color: "gray" }
  }
}

/** Colored hints on an outreach card: drafts, sending, whose turn, silence. */
export function OutreachCardTags({
  tags,
  className,
}: {
  tags: OutreachCardTagResource[] | undefined
  className?: string
}) {
  const t = useTranslations("outreach.tags")
  const format = useFormatter()
  if (!tags?.length) {
    return null
  }
  const label = (tag: OutreachCardTagResource) => {
    switch (tag.kind) {
      case "scheduled":
        return t("scheduled", {
          at: format.dateTime(new Date(tag.at), {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          }),
        })
      case "ourTurn":
        return tag.days > 0
          ? t("ourTurnDays", { days: tag.days })
          : t("ourTurn")
      case "silent":
        return t("silent", { days: tag.days })
      case "stepDue":
        return tag.overdue ? t("stepOverdue") : t("stepToday")
      default:
        return t(tag.kind)
    }
  }
  return (
    <div className={cn("flex flex-wrap gap-1", className)}>
      {tags.map((tag) => {
        const { icon: Icon, color } = look(tag)
        return (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-[11px] leading-none",
              LABEL_COLOR_STYLES[color].chip,
            )}
            key={tag.kind}
          >
            <Icon className="size-3" />
            {label(tag)}
          </span>
        )
      })}
    </div>
  )
}
