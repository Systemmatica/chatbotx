import {
  type ProcessItemKind,
  type ProcessStage,
  processStageKinds,
  processStageOf,
  processStages,
} from "@chatbotx.io/database/partials"

export type ProcessItemState = "on" | "off" | null

/** One object shown inside a process. */
export type ProcessEntry = {
  kind: ProcessItemKind
  entityId: string
  name: string
  state: ProcessItemState
  /** Extra short info: channel type, broadcast status... */
  detail: string | null
  /**
   * `true` when the object was put into the process by hand; `false` when it
   * is shown only because it works with a flow of the process.
   */
  attached: boolean
}

export type ProcessStageGroup = {
  stage: ProcessStage
  kinds: ProcessItemKind[]
  entries: ProcessEntry[]
}

const kindOrder = (kind: ProcessItemKind) =>
  Object.values(processStageKinds).flat().indexOf(kind)

/**
 * Hand-attached objects first, then the ones linked through a flow; an object
 * that is both counts once, as attached.
 */
export const mergeProcessEntries = (
  attached: ProcessEntry[],
  linked: ProcessEntry[],
): ProcessEntry[] => {
  const seen = new Set(attached.map((e) => `${e.kind}:${e.entityId}`))
  const extra = linked.filter((e) => !seen.has(`${e.kind}:${e.entityId}`))
  const unique = new Map<string, ProcessEntry>()
  for (const entry of [...attached, ...extra]) {
    const key = `${entry.kind}:${entry.entityId}`
    if (!unique.has(key)) {
      unique.set(key, entry)
    }
  }
  return [...unique.values()]
}

/** Splits the entries into the four steps, always returning every step. */
export const groupProcessEntries = (
  entries: ProcessEntry[],
): ProcessStageGroup[] =>
  processStages.options.map((stage) => ({
    stage,
    kinds: processStageKinds[stage],
    entries: entries
      .filter((entry) => processStageOf(entry.kind) === stage)
      .sort(
        (a, b) =>
          kindOrder(a.kind) - kindOrder(b.kind) ||
          Number(b.attached) - Number(a.attached) ||
          a.name.localeCompare(b.name),
      ),
  }))
