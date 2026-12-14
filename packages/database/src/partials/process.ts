import { z } from "zod"

/**
 * What can be put into a business process. Each kind points at a row of an
 * existing table (`entityId`), so a process is a layer over the regular
 * builder objects and never changes them.
 */
export const processItemKinds = z.enum([
  "inbox",
  "leadMagnet",
  "trigger",
  "keyword",
  "webhook",
  "flow",
  "aiAgent",
  "sequence",
  "broadcast",
  "kanbanBoard",
])

export type ProcessItemKind = z.infer<typeof processItemKinds>

/** The four steps a process is shown in, in order. */
export const processStages = z.enum(["entry", "reply", "nurture", "track"])

export type ProcessStage = z.infer<typeof processStages>

export const processStageKinds: Record<ProcessStage, ProcessItemKind[]> = {
  entry: ["inbox", "leadMagnet", "trigger", "keyword", "webhook"],
  reply: ["flow", "aiAgent"],
  nurture: ["sequence", "broadcast"],
  track: ["kanbanBoard"],
}

export const processStageOf = (kind: ProcessItemKind): ProcessStage =>
  (Object.entries(processStageKinds).find(([, kinds]) =>
    kinds.includes(kind),
  )?.[0] ?? "entry") as ProcessStage

export const processColors = z.enum([
  "blue",
  "violet",
  "green",
  "amber",
  "rose",
  "slate",
])

export type ProcessColor = z.infer<typeof processColors>
