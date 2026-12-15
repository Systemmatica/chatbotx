import {
  conversationModel,
  createSelectSchema,
} from "@chatbotx.io/database/schema"
import { zodBigintAsString } from "@chatbotx.io/utils"
import z from "zod"
import { inboxTeamResource } from "@/enterprise/features/inbox-teams/schema/resource"
import { contactInboxResource } from "@/features/contact-inboxes/schema/resource"
import { contactResource } from "@/features/contacts/schemas/resource"
import { currentFlowStepResource } from "@/features/flow-steps/schemas/resource"
import { messageResourceWithRelations } from "@/features/messages/schema/resource"
import { userResource } from "@/features/users/schemas/resource"

export const conversationResource = createSelectSchema(conversationModel, {
  id: z.string(),
  contactId: z.string(),
  workspaceId: z.string(),
})
export type ConversationResource = z.infer<typeof conversationResource>

/** Stage of the contact on the funnel board of the flow they are in. */
export const conversationFlowStageResource = z.object({
  boardId: z.string(),
  stageId: z.string(),
  name: z.string(),
  color: z.string().nullable(),
  outcome: z.enum(["won", "lost"]).nullable().optional(),
})
export type ConversationFlowStageResource = z.infer<
  typeof conversationFlowStageResource
>

/** Stage of the contact on a board that is not tied to a flow (status boards). */
export const conversationBoardBadgeResource = z.object({
  boardId: z.string(),
  boardName: z.string(),
  name: z.string(),
  color: z.string().nullable(),
})
export type ConversationBoardBadgeResource = z.infer<
  typeof conversationBoardBadgeResource
>

export const listConversationsItemResource = conversationResource.and(
  z.object({
    contactInboxes: z.array(contactInboxResource),
    messages: z.array(messageResourceWithRelations),
    contact: contactResource.nullable(),
    assignedUser: userResource.nullable(),
    assignedInboxTeam: inboxTeamResource.nullable(),
    // Optional: realtime/partial conversation payloads do not carry it.
    currentFlowStep: currentFlowStepResource.nullable().optional(),
    flowStage: conversationFlowStageResource.nullable().optional(),
    boardBadges: z.array(conversationBoardBadgeResource).optional(),
  }),
)
export type ListConversationItemResource = z.infer<
  typeof listConversationsItemResource
>

export const listConversationsResponse = z.object({
  data: z.array(listConversationsItemResource),
  nextCursor: z.string().nullable(),
  prevCursor: z.string().nullable(),
})
export type ListConversationsResponse = z.infer<
  typeof listConversationsResponse
>

export const findConversationRequest = z.object({
  id: zodBigintAsString(),
  workspaceId: zodBigintAsString(),
})
export type FindConversationRequest = z.infer<typeof findConversationRequest>

export const findConversationResponse = z.object({
  data: listConversationsItemResource,
})
export type FindConversationResponse = z.infer<typeof findConversationResponse>
