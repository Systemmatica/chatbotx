import { zodBigintAsString } from "@chatbotx.io/utils"
import z from "zod"
import { withWorkspaceIdSchema } from "@/features/workspaces/schema/resource"

export const outreachContactRequest = withWorkspaceIdSchema.extend({
  contactId: zodBigintAsString(),
})

export const outreachTextRequest = outreachContactRequest.extend({
  text: z.string().trim().min(1).max(4000),
})

export const outreachSendRequest = outreachTextRequest.extend({
  /** now (default), the contact's working hours, or a chosen moment. */
  when: z.enum(["now", "workHours", "at"]).optional(),
  at: z.coerce.date().optional(),
})

export const outreachCardTagsRequest = withWorkspaceIdSchema.extend({
  contactIds: z.array(zodBigintAsString()).max(1000),
})

const outreachCardTag = z.discriminatedUnion("kind", [
  z.object({
    kind: z.enum(["draft", "draftStale", "waiting", "failed", "meeting"]),
  }),
  z.object({ kind: z.literal("scheduled"), at: z.string() }),
  z.object({ kind: z.enum(["ourTurn", "silent"]), days: z.number() }),
  z.object({
    kind: z.literal("stepDue"),
    date: z.string(),
    overdue: z.boolean(),
  }),
])
export type OutreachCardTagResource = z.infer<typeof outreachCardTag>

export const outreachCardTagsResponse = z.object({
  data: z.record(z.string(), z.array(outreachCardTag)),
})

export const outreachSummaryResponse = z.object({
  data: z
    .object({
      weeks: z.array(
        z.object({
          week: z.string(),
          contacted: z.number(),
          replied: z.number(),
          agreed: z.number(),
        }),
      ),
      statuses: z.array(
        z.object({
          name: z.string(),
          color: z.string().nullable(),
          count: z.number(),
        }),
      ),
      journal: z.array(
        z.object({
          messageId: z.string(),
          conversationId: z.string(),
          contactName: z.string(),
          text: z.string(),
          createdAt: z.coerce.date(),
          state: z.enum(["sent", "pending", "failed"]),
          error: z.string().nullable(),
        }),
      ),
    })
    .nullable(),
})

export type OutreachSummaryResource = NonNullable<
  z.infer<typeof outreachSummaryResponse>["data"]
>

export const outreachStageRequest = outreachContactRequest.extend({
  field: z.enum(["status", "turn", "nextStep", "nextDate"]),
  value: z.string().trim().max(2000),
})

const stageOption = z.object({ name: z.string(), color: z.string().nullable() })

export const outreachStateResource = z.object({
  status: z.string().nullable(),
  turn: z.string().nullable(),
  statusOptions: z.array(stageOption),
  turnOptions: z.array(stageOption),
  draft: z.string().nullable(),
  draftUpdatedAt: z.date().nullable(),
  draftStale: z.boolean(),
  outbox: z.string().nullable(),
  sendState: z.string().nullable(),
  sendUpdatedAt: z.date().nullable(),
  comment: z.string().nullable(),
  nextStep: z.string().nullable(),
  who: z.string().nullable(),
  notionUrl: z.string().nullable(),
  telegramId: z.string().nullable(),
  nextDate: z.string().nullable(),
  sendAt: z.string().nullable(),
})
export type OutreachStateResource = z.infer<typeof outreachStateResource>

export const outreachStateResponse = z.object({
  data: outreachStateResource.nullable(),
})
