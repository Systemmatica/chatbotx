"use client"

import { cn } from "@chatbotx.io/ui/lib/utils"
import type { ConversationBoardBadgeResource } from "@/features/conversations/schema/resource"

/** Tinted chip in the stage color: readable at a glance in a dense list. */
export function StageChip({
  name,
  color,
  title,
  className,
}: {
  name: string
  color: string | null
  title?: string
  className?: string
}) {
  const tint = color ?? "#94a3b8"
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 truncate rounded-full px-2 py-0.5 font-medium text-[11px] leading-4",
        className,
      )}
      style={{
        backgroundColor: `${tint}1f`,
        color: tint,
        boxShadow: `inset 0 0 0 1px ${tint}40`,
      }}
      title={title}
    >
      <span
        aria-hidden
        className="size-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: tint }}
      />
      <span className="truncate">{name}</span>
    </span>
  )
}

export function BoardBadges({
  badges,
  className,
}: {
  badges: ConversationBoardBadgeResource[] | null | undefined
  className?: string
}) {
  if (!badges?.length) {
    return null
  }
  return (
    <div className={cn("flex min-w-0 flex-wrap items-center gap-1", className)}>
      {badges.map((badge) => (
        <StageChip
          color={badge.color}
          key={badge.boardId}
          name={badge.name}
          title={`${badge.boardName}: ${badge.name}`}
        />
      ))}
    </div>
  )
}
