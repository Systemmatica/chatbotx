import {
  automatedResponseService,
  isKeywordMediaFileType,
} from "@chatbotx.io/automated-response"
import {
  conversationService,
  getContactInputAttachments,
  staffNotificationService,
} from "@chatbotx.io/business"
import type { MessageWithAttachments } from "@chatbotx.io/database/repositories"
import type { ConversationModel } from "@chatbotx.io/database/types"
import { emit } from "@chatbotx.io/event-bus"
import {
  IntegrationJobAction,
  integrationQueue,
} from "@chatbotx.io/worker-config"
import { resolveIncomingTextRouting } from "../routing"
import { describeIncomingForStaff } from "../staff-notify"

type RouteIncomingInputProps = {
  conversation: ConversationModel
  message: MessageWithAttachments
  inboxChannel: string
  inboxId: string
  isFromContact: boolean
  isNotPostbackOrQuickReply: boolean
}

/**
 * Sends a stored message to what answers it: the pending challenge, Keywords
 * and AI, or the handoff re-entry; anything else is tracked as no response.
 */
export async function routeIncomingInput(
  props: RouteIncomingInputProps,
): Promise<void> {
  const {
    conversation,
    message,
    inboxChannel,
    inboxId,
    isFromContact,
    isNotPostbackOrQuickReply,
  } = props

  // An image/file message has contentType "text" — only its
  // `attachments` array distinguishes it; a shared location has
  // contentType "location".
  const inputAttachments = getContactInputAttachments(message)
  const hasAttachment = inputAttachments.length > 0
  const isLocation = message.contentType === "location"

  const attachmentFileTypes = inputAttachments.map(
    (attachment) => attachment.fileType,
  )
  const routing = await resolveIncomingTextRouting({
    conversation,
    channel: inboxChannel,
    hasActionableInput: Boolean(
      isFromContact && (message.text || hasAttachment || isLocation),
    ),
    hasText: Boolean(isFromContact && message.text),
    text: message.text,
    hasKeywordMedia: Boolean(
      isFromContact && attachmentFileTypes.some(isKeywordMediaFileType),
    ),
    isConversationActive: (conversation) =>
      conversationService.ensureActive(conversation),
  })

  // Messages without content, not from the contact, or media no
  // keyword matched get no response (postback/quickReply are
  // tracked in their own handlers).
  const trackNoResponse = () =>
    emit("analytics:dashboard", {
      eventType: "message:bot_received",
      workspaceId: message.workspaceId,
      conversationId: message.conversationId,
      channel: inboxChannel,
      inboxId,
      messageId: message.id,
      occurredAt: new Date(),
      hasResponse: false,
      responseType: "none",
      routeType: "fallback",
      result: "fallback",
      aiProvider: "none",
      metadata: {
        latency: 0,
        fallbackReason: message.text ? "not_from_contact" : "no_content",
      },
    })

  // Human mode: the bot stays silent, so tell linked staff (debounced per
  // conversation, enqueue-only, never throws).
  if (routing.type === "humanMode" || routing.type === "handoffReentry") {
    await staffNotificationService.notifyIncomingMessage({
      workspaceId: routing.conversation.workspaceId,
      conversationId: routing.conversation.id,
      contactInboxId: message.contactInboxId,
      text: describeIncomingForStaff(message),
    })
  }

  if (routing.type === "challenge") {
    await integrationQueue.add(
      IntegrationJobAction.runChallenge,
      {
        type: IntegrationJobAction.runChallenge,
        data: {
          conversationId: routing.conversation.id,
          contactInboxId: message.contactInboxId,
          messageId: message.id,
          messageCreatedAt: message.createdAt,
          challenge: routing.challenge,
        },
      },
      {
        jobId: `questionnaire-challenge-${routing.conversation.id}-${message.id}`,
      },
    )
  } else if (routing.type === "automatedResponse") {
    if (routing.clearsChallenge) {
      await conversationService.updateChallenge({
        workspaceId: routing.conversation.workspaceId,
        conversationId: routing.conversation.id,
        challenge: undefined,
      })
    }
    const enqueued = await automatedResponseService.enqueue({
      conversationId: routing.conversation.id,
      contactInboxId: message.contactInboxId,
      messageId: message.id,
      messageCreatedAt: message.createdAt,
      messageText: message.text ?? "",
      attachmentFileTypes,
      workspaceId: routing.conversation.workspaceId,
    })
    if (!enqueued) {
      await trackNoResponse()
    }
  } else if (routing.type === "handoffReentry") {
    await automatedResponseService.enqueueHandoffReentry({
      conversationId: routing.conversation.id,
      contactInboxId: message.contactInboxId,
      messageId: message.id,
      workspaceId: routing.conversation.workspaceId,
    })
  } else if (isNotPostbackOrQuickReply) {
    await trackNoResponse()
  }
}
