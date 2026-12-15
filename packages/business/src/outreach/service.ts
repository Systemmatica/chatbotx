import {
  and,
  db,
  desc,
  eq,
  inArray,
  isNull,
} from "@chatbotx.io/database/client"
import {
  contactCustomFieldModel,
  conversationModel,
  customFieldModel,
  kanbanBoardModel,
  messageModel,
} from "@chatbotx.io/database/schema"
import { contactCustomFieldService } from "../contact-custom-field"

/**
 * Outreach conversations Petr started himself (spaces «Спикерство», «Клиенты»).
 * Everything lives in contact custom fields; the sync script on Petr's Mac
 * reads «Отправка» = «Ждёт отправки» and sends «Ответ к отправке» from his
 * Telegram. A workspace without these fields simply has no outreach panel.
 */
export const OUTREACH_FIELDS = {
  status: "Статус",
  turn: "Чей ход",
  draft: "Предлагаю ответить",
  outbox: "Ответ к отправке",
  send: "Отправка",
  comment: "Комментарий Петра",
  nextStep: "Следующий шаг",
  who: "Кто и что",
  notion: "Карточка в Notion",
  telegramId: "Telegram ID",
} as const
export type OutreachFieldKey = keyof typeof OUTREACH_FIELDS

export const OUTREACH_SEND_WAITING = "Ждёт отправки"

export type OutreachStageOption = { name: string; color: string | null }

export type OutreachState = {
  status: string | null
  turn: string | null
  statusOptions: OutreachStageOption[]
  turnOptions: OutreachStageOption[]
  draft: string | null
  draftUpdatedAt: Date | null
  /** A message from the contact arrived after the draft was written. */
  draftStale: boolean
  outbox: string | null
  sendState: string | null
  sendUpdatedAt: Date | null
  comment: string | null
  nextStep: string | null
  who: string | null
  notionUrl: string | null
  telegramId: string | null
}

export type ContactBoardBadge = {
  boardId: string
  boardName: string
  name: string
  color: string | null
}

type FieldIds = Partial<Record<OutreachFieldKey, string>>

const MAX_COMMENT_LENGTH = 20_000

class OutreachService {
  private async fieldIds(workspaceId: string): Promise<FieldIds> {
    const names = Object.values(OUTREACH_FIELDS) as string[]
    const rows = await db
      .select({ id: customFieldModel.id, name: customFieldModel.name })
      .from(customFieldModel)
      .where(
        and(
          eq(customFieldModel.workspaceId, workspaceId),
          inArray(customFieldModel.name, names),
        ),
      )
    const byName = new Map(rows.map((row) => [row.name, row.id]))
    const ids: FieldIds = {}
    for (const [key, name] of Object.entries(OUTREACH_FIELDS)) {
      const id = byName.get(name)
      if (id) {
        ids[key as OutreachFieldKey] = id
      }
    }
    return ids
  }

  private async stageOptions(
    workspaceId: string,
    customFieldId: string | undefined,
  ): Promise<OutreachStageOption[]> {
    if (!customFieldId) {
      return []
    }
    const board = await db.query.kanbanBoardModel.findFirst({
      where: { workspaceId, customFieldId },
      columns: { stages: true },
    })
    return (board?.stages ?? []).map((stage) => ({
      name: stage.name,
      color: stage.color ?? null,
    }))
  }

  /** `null` when the workspace has no outreach fields or the contact is not an outreach contact. */
  async get(input: {
    workspaceId: string
    contactId: string
  }): Promise<OutreachState | null> {
    const ids = await this.fieldIds(input.workspaceId)
    if (!(ids.draft && ids.send && ids.outbox && ids.status)) {
      return null
    }
    const values = await db
      .select({
        customFieldId: contactCustomFieldModel.customFieldId,
        value: contactCustomFieldModel.value,
        updatedAt: contactCustomFieldModel.updatedAt,
      })
      .from(contactCustomFieldModel)
      .where(
        and(
          eq(contactCustomFieldModel.contactId, input.contactId),
          inArray(
            contactCustomFieldModel.customFieldId,
            Object.values(ids) as string[],
          ),
        ),
      )
    const byField = new Map(values.map((row) => [row.customFieldId, row]))
    const pick = (key: OutreachFieldKey) => {
      const id = ids[key]
      const row = id ? byField.get(id) : undefined
      return row?.value?.trim() ? row : undefined
    }
    if (!(pick("status") || pick("notion"))) {
      return null
    }

    const draft = pick("draft")
    let draftStale = false
    if (draft) {
      const [latestIncoming] = await db
        .select({ createdAt: messageModel.createdAt })
        .from(messageModel)
        .innerJoin(
          conversationModel,
          eq(conversationModel.id, messageModel.conversationId),
        )
        .where(
          and(
            eq(conversationModel.contactId, input.contactId),
            eq(conversationModel.workspaceId, input.workspaceId),
            eq(messageModel.messageType, "incoming"),
          ),
        )
        .orderBy(desc(messageModel.createdAt))
        .limit(1)
      draftStale = Boolean(
        latestIncoming && latestIncoming.createdAt > draft.updatedAt,
      )
    }

    const [statusOptions, turnOptions] = await Promise.all([
      this.stageOptions(input.workspaceId, ids.status),
      this.stageOptions(input.workspaceId, ids.turn),
    ])

    return {
      status: pick("status")?.value ?? null,
      turn: pick("turn")?.value ?? null,
      statusOptions,
      turnOptions,
      draft: draft?.value ?? null,
      draftUpdatedAt: draft?.updatedAt ?? null,
      draftStale,
      outbox: pick("outbox")?.value ?? null,
      sendState: pick("send")?.value ?? null,
      sendUpdatedAt: pick("send")?.updatedAt ?? null,
      comment: pick("comment")?.value ?? null,
      nextStep: pick("nextStep")?.value ?? null,
      who: pick("who")?.value ?? null,
      notionUrl: pick("notion")?.value ?? null,
      telegramId: pick("telegramId")?.value ?? null,
    }
  }

  private async write(
    workspaceId: string,
    contactId: string,
    values: Partial<Record<OutreachFieldKey, string>>,
  ): Promise<void> {
    const ids = await this.fieldIds(workspaceId)
    const set: { customFieldId: string; value: string }[] = []
    for (const [key, value] of Object.entries(values)) {
      const id = ids[key as OutreachFieldKey]
      if (!id) {
        continue
      }
      if (value?.trim()) {
        set.push({ customFieldId: id, value })
      } else {
        await contactCustomFieldService
          .deleteByKey({ workspaceId, contactId, keyword: id })
          .catch(() => undefined)
      }
    }
    if (set.length > 0) {
      await contactCustomFieldService.setValues({
        workspaceId,
        contactId,
        fields: set,
      })
    }
  }

  /** Petr pressed «Отправить»: the sync script sends this text within a minute or two. */
  async requestSend(input: {
    workspaceId: string
    contactId: string
    text: string
  }): Promise<void> {
    await this.write(input.workspaceId, input.contactId, {
      outbox: input.text.trim(),
      send: OUTREACH_SEND_WAITING,
    })
  }

  async cancelSend(input: {
    workspaceId: string
    contactId: string
  }): Promise<void> {
    await this.write(input.workspaceId, input.contactId, {
      outbox: "",
      send: "",
    })
  }

  async dismissDraft(input: {
    workspaceId: string
    contactId: string
  }): Promise<void> {
    await this.write(input.workspaceId, input.contactId, { draft: "" })
  }

  /** Appends a dated line, newest last; the drafting session reads the whole field. */
  async addComment(input: {
    workspaceId: string
    contactId: string
    text: string
    now?: Date
  }): Promise<void> {
    const state = await this.get(input)
    const stamp = (input.now ?? new Date()).toLocaleString("ru-RU", {
      timeZone: "Europe/Moscow",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
    const line = `${stamp}: ${input.text.trim()}`
    const next = [state?.comment, line].filter(Boolean).join("\n")
    await this.write(input.workspaceId, input.contactId, {
      comment: next.slice(-MAX_COMMENT_LENGTH),
    })
  }

  async setStage(input: {
    workspaceId: string
    contactId: string
    field: "status" | "turn" | "nextStep"
    value: string
  }): Promise<void> {
    await this.write(input.workspaceId, input.contactId, {
      [input.field]: input.value,
    })
  }

  /**
   * Stage chips for list items: every board of the workspace that is not tied
   * to a flow (flow boards are shown by the flow badges already).
   */
  async boardBadges(input: {
    workspaceId: string
    contactIds: string[]
  }): Promise<Map<string, ContactBoardBadge[]>> {
    const result = new Map<string, ContactBoardBadge[]>()
    if (input.contactIds.length === 0) {
      return result
    }
    const boards = await db
      .select()
      .from(kanbanBoardModel)
      .where(
        and(
          eq(kanbanBoardModel.workspaceId, input.workspaceId),
          isNull(kanbanBoardModel.flowId),
        ),
      )
      .orderBy(kanbanBoardModel.createdAt)
    if (boards.length === 0) {
      return result
    }
    const values = await db
      .select({
        contactId: contactCustomFieldModel.contactId,
        customFieldId: contactCustomFieldModel.customFieldId,
        value: contactCustomFieldModel.value,
      })
      .from(contactCustomFieldModel)
      .where(
        and(
          inArray(contactCustomFieldModel.contactId, input.contactIds),
          inArray(
            contactCustomFieldModel.customFieldId,
            boards.map((board) => board.customFieldId),
          ),
        ),
      )
    const valueByKey = new Map(
      values.map((row) => [`${row.contactId}:${row.customFieldId}`, row.value]),
    )
    for (const contactId of input.contactIds) {
      const badges: ContactBoardBadge[] = []
      for (const board of boards) {
        const value = valueByKey.get(`${contactId}:${board.customFieldId}`)
        const stage = value
          ? board.stages.find((candidate) => candidate.name === value)
          : undefined
        if (stage) {
          badges.push({
            boardId: board.id,
            boardName: board.name,
            name: stage.name,
            color: stage.color ?? null,
          })
        }
      }
      if (badges.length > 0) {
        result.set(contactId, badges)
      }
    }
    return result
  }
}

export const outreachService = new OutreachService()
