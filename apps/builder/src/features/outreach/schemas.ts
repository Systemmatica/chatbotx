import { zodBigintAsString } from "@chatbotx.io/utils"
import z from "zod"
import { withWorkspaceIdSchema } from "@/features/workspaces/schema/resource"

export const outreachContactRequest = withWorkspaceIdSchema.extend({
  contactId: zodBigintAsString(),
})

export const outreachTextRequest = outreachContactRequest.extend({
  text: z.string().trim().min(1).max(4000),
})

export const outreachStageRequest = outreachContactRequest.extend({
  field: z.enum(["status", "turn", "nextStep"]),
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
})
export type OutreachStateResource = z.infer<typeof outreachStateResource>

export const outreachStateResponse = z.object({
  data: outreachStateResource.nullable(),
})
