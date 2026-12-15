import {
  and,
  db,
  desc,
  eq,
  inArray,
  isNull,
  sql,
} from "@chatbotx.io/database/client"
import {
  contactCustomFieldModel,
  contactInboxModel,
  contactModel,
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
  /** Date (YYYY-MM-DD) the next step is due; drives «на сегодня». */
  nextDate: "Дата следующего шага",
  /** ISO time before which a queued reply must not go out. */
  sendAt: "Отправить не раньше",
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
  nextDate: string | null
  sendAt: string | null
}

/**
 * Visual hints on Kanban cards. Labels are built on the client from the
 * kind, so they stay translatable.
 */
export type OutreachCardTag =
  | { kind: "draft" | "draftStale" | "waiting" | "failed" | "meeting" }
  | { kind: "scheduled"; at: string }
  | { kind: "ourTurn" | "silent"; days: number }
  | { kind: "stepDue"; date: string; overdue: boolean }

/** Working hours of the contact; a scheduled reply waits for the next window. */
const WORK_START_HOUR = 10
const WORK_END_HOUR = 20
const DEFAULT_TIMEZONE = "Europe/Moscow"
const DAY_MS = 24 * 60 * 60 * 1000
/** «Молчит» shows after this many days without an answer. */
const SILENT_AFTER_DAYS = 3

const hourIn = (date: Date, timeZone: string): number =>
  Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(date),
  )

/** Next moment inside the contact's working hours (now, if already inside). */
export const nextWorkingMoment = (now: Date, timeZone: string): Date => {
  let zone = timeZone
  try {
    hourIn(now, zone)
  } catch {
    zone = DEFAULT_TIMEZONE
  }
  const hour = hourIn(now, zone)
  if (hour >= WORK_START_HOUR && hour < WORK_END_HOUR) {
    return now
  }
  // Walk forward hour by hour until the window opens; at most a day.
  const start = new Date(now)
  start.setUTCMinutes(0, 0, 0)
  for (let step = 1; step <= 24; step++) {
    const candidate = new Date(start.getTime() + step * 60 * 60 * 1000)
    if (hourIn(candidate, zone) === WORK_START_HOUR) {
      return candidate
    }
  }
  return now
}

const todayIn = (timeZone: string, now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone }).format(now)

export type OutreachWeek = {
  /** Monday of the week, YYYY-MM-DD. */
  week: string
  /** Contacts Petr wrote to first in this week. */
  contacted: number
  /** Contacts who answered for the first time in this week. */
  replied: number
  /** Contacts moved to «Договорились» in this week. */
  agreed: number
}

export type OutreachJournalEntry = {
  messageId: string
  conversationId: string
  contactName: string
  text: string
  createdAt: Date
  state: "sent" | "pending" | "failed"
  error: string | null
}

export type OutreachSummary = {
  weeks: OutreachWeek[]
  statuses: { name: string; color: string | null; count: number }[]
  journal: OutreachJournalEntry[]
}

const SUMMARY_WEEKS = 8
const TAG_PATTERN = /<[^>]+>/g
const JOURNAL_SIZE = 40
const AGREED_STATUS = "Договорились"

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
      nextDate: pick("nextDate")?.value ?? null,
      sendAt: pick("sendAt")?.value ?? null,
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

  /**
   * Petr pressed «Отправить»: the sync script sends this text within a minute
   * or two. «workHours» holds it until the contact's working hours (their
   * timezone, Moscow when unknown); `at` holds it until that moment.
   */
  async requestSend(input: {
    workspaceId: string
    contactId: string
    text: string
    when?: "now" | "workHours" | "at"
    at?: Date
  }): Promise<{ sendAt: Date | null }> {
    let sendAt: Date | null = null
    if (input.when === "at" && input.at && input.at > new Date()) {
      sendAt = input.at
    } else if (input.when === "workHours") {
      const contact = await db.query.contactModel.findFirst({
        where: { id: input.contactId, workspaceId: input.workspaceId },
        columns: { timezone: true },
      })
      const moment = nextWorkingMoment(
        new Date(),
        contact?.timezone || DEFAULT_TIMEZONE,
      )
      sendAt = moment > new Date() ? moment : null
    }
    await this.write(input.workspaceId, input.contactId, {
      outbox: input.text.trim(),
      send: OUTREACH_SEND_WAITING,
      sendAt: sendAt ? sendAt.toISOString() : "",
    })
    return { sendAt }
  }

  async cancelSend(input: {
    workspaceId: string
    contactId: string
  }): Promise<void> {
    await this.write(input.workspaceId, input.contactId, {
      outbox: "",
      send: "",
      sendAt: "",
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
    field: "status" | "turn" | "nextStep" | "nextDate"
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

  /** Tags for Kanban cards of outreach contacts (see `OutreachCardTag`). */
  async cardTags(input: {
    workspaceId: string
    contactIds: string[]
    now?: Date
  }): Promise<Map<string, OutreachCardTag[]>> {
    const result = new Map<string, OutreachCardTag[]>()
    if (input.contactIds.length === 0) {
      return result
    }
    const ids = await this.fieldIds(input.workspaceId)
    if (!(ids.status && ids.send)) {
      return result
    }
    const now = input.now ?? new Date()
    const fieldIds = Object.values(ids) as string[]
    const [values, inboxes] = await Promise.all([
      db
        .select({
          contactId: contactCustomFieldModel.contactId,
          customFieldId: contactCustomFieldModel.customFieldId,
          value: contactCustomFieldModel.value,
          updatedAt: contactCustomFieldModel.updatedAt,
        })
        .from(contactCustomFieldModel)
        .where(
          and(
            inArray(contactCustomFieldModel.contactId, input.contactIds),
            inArray(contactCustomFieldModel.customFieldId, fieldIds),
          ),
        ),
      db
        .select({
          contactId: contactInboxModel.contactId,
          lastIn: contactInboxModel.lastIncomingMessageAt,
          lastOut: contactInboxModel.lastOutboundMessageAt,
          timezone: contactModel.timezone,
        })
        .from(contactInboxModel)
        .innerJoin(
          contactModel,
          eq(contactModel.id, contactInboxModel.contactId),
        )
        .where(
          and(
            eq(contactModel.workspaceId, input.workspaceId),
            inArray(contactInboxModel.contactId, input.contactIds),
          ),
        ),
    ])
    const byContact = new Map<
      string,
      Map<string, { value: string; updatedAt: Date }>
    >()
    for (const row of values) {
      const fields = byContact.get(row.contactId) ?? new Map()
      fields.set(row.customFieldId, row)
      byContact.set(row.contactId, fields)
    }
    const activity = new Map<
      string,
      { lastIn: Date | null; lastOut: Date | null; timezone: string | null }
    >()
    for (const row of inboxes) {
      const known = activity.get(row.contactId)
      activity.set(row.contactId, {
        lastIn: latest(known?.lastIn, row.lastIn),
        lastOut: latest(known?.lastOut, row.lastOut),
        timezone: row.timezone,
      })
    }
    const days = (from: Date | null | undefined) =>
      from ? Math.floor((now.getTime() - from.getTime()) / DAY_MS) : 0

    for (const contactId of input.contactIds) {
      const fields = byContact.get(contactId)
      if (!fields) {
        continue
      }
      const pick = (key: OutreachFieldKey) => {
        const id = ids[key]
        const row = id ? fields.get(id) : undefined
        return row?.value?.trim() ? row : undefined
      }
      if (!(pick("status") || pick("notion"))) {
        continue
      }
      const tags: OutreachCardTag[] = []
      const send = pick("send")?.value ?? ""
      const draft = pick("draft")
      const seen = activity.get(contactId)
      const sendAt = pick("sendAt")?.value
      if (send === OUTREACH_SEND_WAITING) {
        if (sendAt && new Date(sendAt) > now) {
          tags.push({ kind: "scheduled", at: sendAt })
        } else {
          tags.push({ kind: "waiting" })
        }
      } else if (send.startsWith("Не отправлено")) {
        tags.push({ kind: "failed" })
      } else if (draft) {
        const stale = !!seen?.lastIn && seen.lastIn > draft.updatedAt
        tags.push({ kind: stale ? "draftStale" : "draft" })
      }
      const turn = pick("turn")?.value
      if (turn === "Наш ход") {
        tags.push({ kind: "ourTurn", days: days(seen?.lastIn) })
      } else if (turn === "Встреча") {
        tags.push({ kind: "meeting" })
      } else if (turn === "Ждём их") {
        const silentDays = days(seen?.lastOut)
        if (silentDays >= SILENT_AFTER_DAYS) {
          tags.push({ kind: "silent", days: silentDays })
        }
      }
      const nextDate = pick("nextDate")?.value
      if (nextDate) {
        const today = todayIn(seen?.timezone || DEFAULT_TIMEZONE, now)
        if (nextDate <= today) {
          tags.push({
            kind: "stepDue",
            date: nextDate,
            overdue: nextDate < today,
          })
        }
      }
      if (tags.length > 0) {
        result.set(contactId, tags)
      }
    }
    return result
  }

  /**
   * Funnel by week (first message, first answer, agreed), contacts per
   * status, and the latest messages Petr sent with their delivery state.
   */
  async summary(input: {
    workspaceId: string
  }): Promise<OutreachSummary | null> {
    const ids = await this.fieldIds(input.workspaceId)
    if (!(ids.status && ids.send)) {
      return null
    }
    const ws = input.workspaceId
    const weeksResult = await db.execute<{
      week: string
      contacted: number
      replied: number
      agreed: number
    }>(sql`
      with firsts as (
        select c."contactId",
          min(m."createdAt") filter (where m."messageType" = 'outgoing') as first_out,
          min(m."createdAt") filter (where m."messageType" = 'incoming') as first_in
        from "Message" m join "Conversation" c on c.id = m."conversationId"
        where c."workspaceId" = ${ws} and m."deletedAt" is null
        group by c."contactId"
      ),
      agreed as (
        select v."updatedAt" as at from "ContactCustomField" v
        where v."customFieldId" = ${ids.status} and v.value = ${AGREED_STATUS}
      ),
      weeks as (
        select generate_series(
          date_trunc('week', now() at time zone 'Europe/Moscow') - interval '${sql.raw(String(SUMMARY_WEEKS - 1))} weeks',
          date_trunc('week', now() at time zone 'Europe/Moscow'),
          interval '1 week') as week
      )
      select to_char(w.week, 'YYYY-MM-DD') as week,
        (select count(*) from firsts f where date_trunc('week', f.first_out at time zone 'Europe/Moscow') = w.week)::int as contacted,
        (select count(*) from firsts f where f.first_in > f.first_out and date_trunc('week', f.first_in at time zone 'Europe/Moscow') = w.week)::int as replied,
        (select count(*) from agreed a where date_trunc('week', a.at at time zone 'Europe/Moscow') = w.week)::int as agreed
      from weeks w order by w.week desc
    `)
    const statusRows = await db.execute<{ value: string; count: number }>(sql`
      select v.value, count(*)::int as count from "ContactCustomField" v
      where v."customFieldId" = ${ids.status} group by v.value
    `)
    const options = await this.stageOptions(ws, ids.status)
    const counts = new Map(statusRows.rows.map((row) => [row.value, row.count]))
    const statuses = options.map((option) => ({
      ...option,
      count: counts.get(option.name) ?? 0,
    }))
    const journalRows = await db.execute<{
      id: string
      conversationId: string
      name: string
      text: string | null
      createdAt: Date
      sourceId: string | null
      sendError: string | null
    }>(sql`
      select m.id::text, c.id::text as "conversationId",
        trim(coalesce(ct."fullName", coalesce(ct."firstName", '') || ' ' || coalesce(ct."lastName", ''))) as name,
        m.text, m."createdAt", m."sourceId", m."sendError"
      from "Message" m
      join "Conversation" c on c.id = m."conversationId"
      join "Contact" ct on ct.id = c."contactId"
      where c."workspaceId" = ${ws} and m."messageType" = 'outgoing'
        and m."senderType" = 'user' and m."deletedAt" is null
      order by m."createdAt" desc limit ${JOURNAL_SIZE}
    `)
    const journal = journalRows.rows.map((row) => {
      let state: OutreachJournalEntry["state"] = "pending"
      if (row.sendError) {
        state = "failed"
      } else if (row.sourceId) {
        state = "sent"
      }
      return {
        messageId: row.id,
        conversationId: row.conversationId,
        contactName: row.name,
        text: (row.text ?? "").replace(TAG_PATTERN, "").slice(0, 200),
        createdAt: new Date(row.createdAt),
        state,
        error: row.sendError,
      }
    })
    return {
      weeks: weeksResult.rows.map((row) => ({
        ...row,
        week: String(row.week),
      })),
      statuses,
      journal,
    }
  }
}

export const outreachService = new OutreachService()

const latest = (a: Date | null | undefined, b: Date | null | undefined) => {
  if (!a) {
    return b ?? null
  }
  if (!b) {
    return a
  }
  return a > b ? a : b
}
