import { createMessageRepository } from "@chatbotx.io/database/repositories"
import { formattedTextToPlainText } from "./formatted-text"

/** Longest stored preview of the replied-to message. */
const REPLY_PREVIEW_LENGTH = 300

/**
 * A chat reply keeps a snapshot of the message it answers, so the bubble can
 * show the quote without loading that message (it may be far above).
 */
export async function buildChatReplyAttributes(input: {
  workspaceId: string
  replyToMessageId: string
  replyToMessageCreatedAt: Date
  replyQuote?: string
}): Promise<Record<string, unknown> | null> {
  const repository = await createMessageRepository()
  const parent = await repository.findById({
    id: input.replyToMessageId,
    createdAt: input.replyToMessageCreatedAt,
    workspaceId: input.workspaceId,
  })
  if (!parent) {
    return null
  }

  const attributes = (parent.contentAttributes ?? {}) as { format?: string }
  const text = parent.text ?? ""
  return {
    replyTo: {
      id: parent.id,
      createdAt: new Date(parent.createdAt).toISOString(),
      text: (attributes.format === "html"
        ? formattedTextToPlainText(text)
        : text
      ).slice(0, REPLY_PREVIEW_LENGTH),
      out: parent.messageType === "outgoing",
    },
    ...(input.replyQuote ? { replyQuote: input.replyQuote } : {}),
  }
}
