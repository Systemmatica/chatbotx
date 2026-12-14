import type {
  ProcessColor,
  ProcessItemKind,
  ProcessStage,
} from "@chatbotx.io/database/partials"
import {
  BrainIcon,
  ChevronsRightIcon,
  DoorOpenIcon,
  type LucideIcon,
  MagnetIcon,
  MessageSquareReplyIcon,
  RadioIcon,
  RadioTowerIcon,
  RepeatIcon,
  SquareKanbanIcon,
  TextCursorInputIcon,
  WebhookIcon,
  WorkflowIcon,
  ZapIcon,
} from "lucide-react"

export const kindIcons: Record<ProcessItemKind, LucideIcon> = {
  inbox: RadioTowerIcon,
  leadMagnet: MagnetIcon,
  trigger: ZapIcon,
  keyword: TextCursorInputIcon,
  webhook: WebhookIcon,
  flow: WorkflowIcon,
  aiAgent: BrainIcon,
  sequence: ChevronsRightIcon,
  broadcast: RadioIcon,
  kanbanBoard: SquareKanbanIcon,
}

export const stageIcons: Record<ProcessStage, LucideIcon> = {
  entry: DoorOpenIcon,
  reply: MessageSquareReplyIcon,
  nurture: RepeatIcon,
  track: SquareKanbanIcon,
}

/** Where an object of the process opens. */
export const kindHref = (
  workspaceId: string,
  kind: ProcessItemKind,
  entityId: string,
): string => {
  const base = `/space/${workspaceId}`
  switch (kind) {
    case "flow":
      return `${base}/flows/${entityId}`
    case "sequence":
      return `${base}/sequences/${entityId}`
    case "trigger":
      return `${base}/triggers/${entityId}/edit`
    case "webhook":
      return `${base}/webhooks/${entityId}/edit`
    default:
      return kindListHref(workspaceId, kind)
  }
}

/** The regular section of the builder where objects of a kind are created. */
export const kindListHref = (
  workspaceId: string,
  kind: ProcessItemKind,
): string => {
  const base = `/space/${workspaceId}`
  const paths: Record<ProcessItemKind, string> = {
    inbox: "/settings/channels",
    leadMagnet: "/lead-magnets",
    trigger: "/triggers",
    keyword: "/automated-responses",
    webhook: "/webhooks",
    flow: "/flows",
    aiAgent: "/ai-agents",
    sequence: "/sequences",
    broadcast: "/broadcasts",
    kanbanBoard: "/kanban",
  }
  return `${base}${paths[kind]}`
}

type ColorClasses = { dot: string; soft: string; text: string; ring: string }

/** Literal class names so Tailwind keeps them. */
export const processColorClasses: Record<ProcessColor, ColorClasses> = {
  blue: {
    dot: "bg-blue-500",
    soft: "bg-blue-500/10",
    text: "text-blue-600 dark:text-blue-400",
    ring: "ring-blue-500",
  },
  violet: {
    dot: "bg-violet-500",
    soft: "bg-violet-500/10",
    text: "text-violet-600 dark:text-violet-400",
    ring: "ring-violet-500",
  },
  green: {
    dot: "bg-emerald-500",
    soft: "bg-emerald-500/10",
    text: "text-emerald-600 dark:text-emerald-400",
    ring: "ring-emerald-500",
  },
  amber: {
    dot: "bg-amber-500",
    soft: "bg-amber-500/10",
    text: "text-amber-600 dark:text-amber-400",
    ring: "ring-amber-500",
  },
  rose: {
    dot: "bg-rose-500",
    soft: "bg-rose-500/10",
    text: "text-rose-600 dark:text-rose-400",
    ring: "ring-rose-500",
  },
  slate: {
    dot: "bg-slate-500",
    soft: "bg-slate-500/10",
    text: "text-slate-600 dark:text-slate-300",
    ring: "ring-slate-500",
  },
}

export const colorClassesOf = (color: string): ColorClasses =>
  processColorClasses[color as ProcessColor] ?? processColorClasses.blue
