import {
  type AnyColumn,
  and,
  asc,
  db,
  desc,
  eq,
  inArray,
  isNotNull,
  type SQL,
} from "@chatbotx.io/database/client"
import type {
  ProcessColor,
  ProcessItemKind,
} from "@chatbotx.io/database/partials"
import {
  aiAgentModel,
  automatedResponseModel,
  broadcastModel,
  flowModel,
  inboxModel,
  kanbanBoardModel,
  leadMagnetModel,
  processItemModel,
  processModel,
  sequenceModel,
  sequenceStepModel,
  triggerModel,
  webhookModel,
} from "@chatbotx.io/database/schema"
import type { ProcessModel } from "@chatbotx.io/database/types"
import { notFoundException } from "../errors"
import {
  groupProcessEntries,
  mergeProcessEntries,
  type ProcessEntry,
  type ProcessItemState,
  type ProcessStageGroup,
} from "./grouping"

/** How many objects of one kind the "add to process" picker lists. */
const CANDIDATES_LIMIT = 500

type Row = {
  id: string
  name: string
  state: ProcessItemState
  detail: string | null
}

const onOff = (value: boolean): ProcessItemState => (value ? "on" : "off")

/**
 * Reads the objects of one kind: all of the workspace (picker) or only the
 * given ids (process screen). Each kind lives in its own table.
 */
const loadRows = async (
  kind: ProcessItemKind,
  workspaceId: string,
  ids?: string[],
): Promise<Row[]> => {
  if (ids && ids.length === 0) {
    return []
  }
  const scope = (table: {
    id: AnyColumn
    workspaceId: AnyColumn
  }): SQL | undefined =>
    and(
      eq(table.workspaceId, workspaceId),
      ids ? inArray(table.id, ids) : undefined,
    )

  switch (kind) {
    case "flow": {
      const rows = await db
        .select({
          id: flowModel.id,
          name: flowModel.name,
          on: flowModel.active,
        })
        .from(flowModel)
        .where(scope(flowModel))
        .orderBy(asc(flowModel.name))
        .limit(CANDIDATES_LIMIT)
      return rows.map((r) => ({ ...r, state: onOff(r.on), detail: null }))
    }
    case "sequence": {
      const rows = await db
        .select({
          id: sequenceModel.id,
          name: sequenceModel.name,
          on: sequenceModel.active,
        })
        .from(sequenceModel)
        .where(scope(sequenceModel))
        .orderBy(asc(sequenceModel.name))
        .limit(CANDIDATES_LIMIT)
      return rows.map((r) => ({ ...r, state: onOff(r.on), detail: null }))
    }
    case "broadcast": {
      const rows = await db
        .select({
          id: broadcastModel.id,
          name: broadcastModel.name,
          status: broadcastModel.status,
        })
        .from(broadcastModel)
        .where(scope(broadcastModel))
        .orderBy(asc(broadcastModel.name))
        .limit(CANDIDATES_LIMIT)
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        state: null,
        detail: r.status,
      }))
    }
    case "trigger": {
      const rows = await db
        .select({
          id: triggerModel.id,
          name: triggerModel.name,
          on: triggerModel.active,
        })
        .from(triggerModel)
        .where(scope(triggerModel))
        .orderBy(asc(triggerModel.name))
        .limit(CANDIDATES_LIMIT)
      return rows.map((r) => ({ ...r, state: onOff(r.on), detail: null }))
    }
    case "keyword": {
      const rows = await db
        .select({
          id: automatedResponseModel.id,
          keywords: automatedResponseModel.keywords,
          on: automatedResponseModel.status,
        })
        .from(automatedResponseModel)
        .where(scope(automatedResponseModel))
        .orderBy(asc(automatedResponseModel.createdAt))
        .limit(CANDIDATES_LIMIT)
      return rows.map((r) => ({
        id: r.id,
        name: r.keywords.join(", ") || "—",
        state: onOff(r.on),
        detail: null,
      }))
    }
    case "webhook": {
      const rows = await db
        .select({
          id: webhookModel.id,
          name: webhookModel.name,
          on: webhookModel.active,
        })
        .from(webhookModel)
        .where(scope(webhookModel))
        .orderBy(asc(webhookModel.name))
        .limit(CANDIDATES_LIMIT)
      return rows.map((r) => ({ ...r, state: onOff(r.on), detail: null }))
    }
    case "inbox": {
      const rows = await db
        .select({
          id: inboxModel.id,
          name: inboxModel.name,
          channel: inboxModel.channel,
          status: inboxModel.status,
        })
        .from(inboxModel)
        .where(scope(inboxModel))
        .orderBy(asc(inboxModel.name))
        .limit(CANDIDATES_LIMIT)
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        state: onOff(r.status === "connected"),
        detail: r.channel,
      }))
    }
    case "leadMagnet": {
      const rows = await db
        .select({ id: leadMagnetModel.id, name: leadMagnetModel.name })
        .from(leadMagnetModel)
        .where(scope(leadMagnetModel))
        .orderBy(asc(leadMagnetModel.name))
        .limit(CANDIDATES_LIMIT)
      return rows.map((r) => ({ ...r, state: null, detail: null }))
    }
    case "aiAgent": {
      const rows = await db
        .select({ id: aiAgentModel.id, name: aiAgentModel.name })
        .from(aiAgentModel)
        .where(scope(aiAgentModel))
        .orderBy(asc(aiAgentModel.name))
        .limit(CANDIDATES_LIMIT)
      return rows.map((r) => ({ ...r, state: null, detail: null }))
    }
    case "kanbanBoard": {
      const rows = await db
        .select({ id: kanbanBoardModel.id, name: kanbanBoardModel.name })
        .from(kanbanBoardModel)
        .where(scope(kanbanBoardModel))
        .orderBy(asc(kanbanBoardModel.name))
        .limit(CANDIDATES_LIMIT)
      return rows.map((r) => ({ ...r, state: null, detail: null }))
    }
    default:
      return []
  }
}

const toEntries = (
  kind: ProcessItemKind,
  rows: Row[],
  attached: boolean,
): ProcessEntry[] =>
  rows.map((row) => ({
    kind,
    entityId: row.id,
    name: row.name,
    state: row.state,
    detail: row.detail,
    attached,
  }))

/**
 * Objects that work with the given flows: keywords and broadcasts that start
 * them, sequences whose steps send them, boards built on them. They show up in
 * the process without being attached by hand.
 */
const loadLinkedIds = async (
  workspaceId: string,
  flowIds: string[],
): Promise<Partial<Record<ProcessItemKind, string[]>>> => {
  if (flowIds.length === 0) {
    return {}
  }
  const [keywords, broadcasts, steps, boards] = await Promise.all([
    db
      .select({ id: automatedResponseModel.id })
      .from(automatedResponseModel)
      .where(
        and(
          eq(automatedResponseModel.workspaceId, workspaceId),
          inArray(automatedResponseModel.flowId, flowIds),
        ),
      ),
    db
      .select({ id: broadcastModel.id })
      .from(broadcastModel)
      .where(
        and(
          eq(broadcastModel.workspaceId, workspaceId),
          inArray(broadcastModel.flowId, flowIds),
        ),
      ),
    db
      .selectDistinct({ id: sequenceStepModel.sequenceId })
      .from(sequenceStepModel)
      .where(
        and(
          isNotNull(sequenceStepModel.flowId),
          inArray(sequenceStepModel.flowId, flowIds),
        ),
      ),
    db
      .select({ id: kanbanBoardModel.id })
      .from(kanbanBoardModel)
      .where(
        and(
          eq(kanbanBoardModel.workspaceId, workspaceId),
          inArray(kanbanBoardModel.flowId, flowIds),
        ),
      ),
  ])
  return {
    keyword: keywords.map((r) => r.id),
    broadcast: broadcasts.map((r) => r.id),
    sequence: steps.map((r) => String(r.id)),
    kanbanBoard: boards.map((r) => r.id),
  }
}

export type ProcessSummary = ProcessModel & {
  stages: { stage: ProcessStageGroup["stage"]; count: number }[]
  total: number
}

export type ProcessDetail = ProcessModel & { stages: ProcessStageGroup[] }

/** Business processes: the core screen of the builder. */
class ProcessService {
  private async findOrFail(workspaceId: string, processId: string) {
    const process = await db.query.processModel.findFirst({
      where: { id: processId, workspaceId },
    })
    if (!process) {
      throw notFoundException("Process not found")
    }
    return process
  }

  private async buildStages(
    process: ProcessModel,
  ): Promise<ProcessStageGroup[]> {
    const items = await db
      .select({
        kind: processItemModel.kind,
        entityId: processItemModel.entityId,
      })
      .from(processItemModel)
      .where(eq(processItemModel.processId, process.id))

    const idsByKind = new Map<ProcessItemKind, string[]>()
    for (const item of items) {
      const kind = item.kind as ProcessItemKind
      idsByKind.set(kind, [...(idsByKind.get(kind) ?? []), item.entityId])
    }

    const attachedKinds = [...idsByKind.keys()]
    const attachedRows = await Promise.all(
      attachedKinds.map((kind) =>
        loadRows(kind, process.workspaceId, idsByKind.get(kind)),
      ),
    )
    const attached = attachedKinds.flatMap((kind, i) =>
      toEntries(kind, attachedRows[i] ?? [], true),
    )

    const flowIds = attached
      .filter((e) => e.kind === "flow")
      .map((e) => e.entityId)
    const linkedIds = await loadLinkedIds(process.workspaceId, flowIds)
    const linkedKinds = Object.keys(linkedIds) as ProcessItemKind[]
    const linkedRows = await Promise.all(
      linkedKinds.map((kind) =>
        loadRows(kind, process.workspaceId, linkedIds[kind] ?? []),
      ),
    )
    const linked = linkedKinds.flatMap((kind, i) =>
      toEntries(kind, linkedRows[i] ?? [], false),
    )

    return groupProcessEntries(mergeProcessEntries(attached, linked))
  }

  async list(workspaceId: string): Promise<ProcessSummary[]> {
    const processes = await db
      .select()
      .from(processModel)
      .where(eq(processModel.workspaceId, workspaceId))
      .orderBy(asc(processModel.position), asc(processModel.createdAt))

    return await Promise.all(
      processes.map(async (process) => {
        const stages = await this.buildStages(process)
        return {
          ...process,
          stages: stages.map((group) => ({
            stage: group.stage,
            count: group.entries.length,
          })),
          total: stages.reduce((sum, group) => sum + group.entries.length, 0),
        }
      }),
    )
  }

  async get(workspaceId: string, processId: string): Promise<ProcessDetail> {
    const process = await this.findOrFail(workspaceId, processId)
    return { ...process, stages: await this.buildStages(process) }
  }

  async create(input: {
    workspaceId: string
    name: string
    description?: string | null
    color?: ProcessColor
  }): Promise<ProcessModel> {
    const [last] = await db
      .select({ position: processModel.position })
      .from(processModel)
      .where(eq(processModel.workspaceId, input.workspaceId))
      .orderBy(desc(processModel.position))
      .limit(1)
    const [created] = await db
      .insert(processModel)
      .values({
        workspaceId: input.workspaceId,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        color: input.color ?? "blue",
        position: (last?.position ?? 0) + 1,
      })
      .returning()
    return created as ProcessModel
  }

  async update(input: {
    workspaceId: string
    processId: string
    name?: string
    description?: string | null
    color?: ProcessColor
  }): Promise<ProcessModel> {
    await this.findOrFail(input.workspaceId, input.processId)
    const [updated] = await db
      .update(processModel)
      .set({
        ...(input.name === undefined ? {} : { name: input.name.trim() }),
        ...(input.description === undefined
          ? {}
          : { description: input.description?.trim() || null }),
        ...(input.color === undefined ? {} : { color: input.color }),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(processModel.id, input.processId),
          eq(processModel.workspaceId, input.workspaceId),
        ),
      )
      .returning()
    return updated as ProcessModel
  }

  async remove(workspaceId: string, processId: string): Promise<void> {
    await this.findOrFail(workspaceId, processId)
    await db
      .delete(processModel)
      .where(
        and(
          eq(processModel.id, processId),
          eq(processModel.workspaceId, workspaceId),
        ),
      )
  }

  /** Idempotent. The object must belong to the same workspace. */
  async attach(input: {
    workspaceId: string
    processId: string
    kind: ProcessItemKind
    entityId: string
  }): Promise<void> {
    await this.findOrFail(input.workspaceId, input.processId)
    const [row] = await loadRows(input.kind, input.workspaceId, [
      input.entityId,
    ])
    if (!row) {
      throw notFoundException("Object not found")
    }
    await db
      .insert(processItemModel)
      .values({
        processId: input.processId,
        workspaceId: input.workspaceId,
        kind: input.kind,
        entityId: input.entityId,
      })
      .onConflictDoNothing({
        target: [
          processItemModel.processId,
          processItemModel.kind,
          processItemModel.entityId,
        ],
      })
  }

  /** Idempotent. */
  async detach(input: {
    workspaceId: string
    processId: string
    kind: ProcessItemKind
    entityId: string
  }): Promise<void> {
    await db
      .delete(processItemModel)
      .where(
        and(
          eq(processItemModel.processId, input.processId),
          eq(processItemModel.workspaceId, input.workspaceId),
          eq(processItemModel.kind, input.kind),
          eq(processItemModel.entityId, input.entityId),
        ),
      )
  }

  /** Objects of one kind the member can put into a process. */
  async candidates(input: {
    workspaceId: string
    kind: ProcessItemKind
  }): Promise<
    {
      entityId: string
      name: string
      state: ProcessItemState
      detail: string | null
    }[]
  > {
    const rows = await loadRows(input.kind, input.workspaceId)
    return rows.map((row) => ({
      entityId: row.id,
      name: row.name,
      state: row.state,
      detail: row.detail,
    }))
  }
}

export const processService = new ProcessService()
