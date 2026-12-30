import { zodBigintAsString } from "@chatbotx.io/utils"
import { z } from "zod"

// Mirrors `contactEventFeedTypes` in @chatbotx.io/business (kept local so
// client components never pull the server-side business barrel).
export const contactEventItemTypes = z.enum([
  "contactCreated",
  "channelConnected",
  "tagAdded",
  "tagRemoved",
  "leadMagnetReceived",
  "customFieldChanged",
  "flowStarted",
  "stepReached",
  "noteAdded",
  "assignmentChanged",
  "conversationClosed",
])
export type ContactEventItemType = z.infer<typeof contactEventItemTypes>

export const CONTACT_EVENT_PAGE_SIZE = 20

export const listContactEventRequest = z.object({
  workspaceId: zodBigintAsString(),
  contactId: zodBigintAsString(),
  cursor: z.string().max(512).nullish(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
})
export type ListContactEventRequest = z.infer<typeof listContactEventRequest>

const nullableText = z.string().nullable().optional()

export const contactEventItemResource = z.object({
  id: z.string(),
  type: contactEventItemTypes,
  occurredAt: z.coerce.date(),
  actor: z
    .object({
      type: z.enum(["user", "bot", "api"]),
      userId: z.string().nullable(),
      name: z.string().nullable(),
    })
    .nullable(),
  details: z.object({
    channel: nullableText,
    source: nullableText,
    inboxName: nullableText,
    tagName: nullableText,
    leadMagnetName: nullableText,
    customFieldName: nullableText,
    oldValue: nullableText,
    newValue: nullableText,
    flowId: nullableText,
    flowName: nullableText,
    nodeType: nullableText,
    nodeName: nullableText,
    nodePreview: nullableText,
    assigneeName: nullableText,
    assigneeKind: z.enum(["user", "team"]).nullable().optional(),
    notePreview: nullableText,
  }),
})
export type ContactEventItemResource = z.infer<typeof contactEventItemResource>

export const listContactEventResponse = z.object({
  data: z.array(contactEventItemResource),
  nextCursor: z.string().nullable(),
})
export type ListContactEventResponse = z.infer<typeof listContactEventResponse>
