/**
 * Telegram details the outreach sync keeps in `Message.contentAttributes`
 * (they have no columns of their own). The builder writes the same shape for
 * replies sent from the inbox, so both directions read alike.
 */
export type ChatReplyTo = {
  id: string
  createdAt: string
  /** Plain-text snippet of the message replied to. */
  text: string
  /** True when the replied-to message is ours (outgoing). */
  out: boolean
}

export type ChatMeta = {
  /** Text is Telegram-style HTML (b, i, u, s, code, pre, a, blockquote). */
  formatted: boolean
  replyTo: ChatReplyTo | null
  /** The exact fragment quoted from the replied-to message. */
  replyQuote: string | null
  /** Speech-to-text of a voice or video note. */
  transcript: string | null
  edited: boolean
  forwardedFrom: string | null
}

const str = (value: unknown): string | null =>
  typeof value === "string" && value.length > 0 ? value : null

export const readChatMeta = (contentAttributes: unknown): ChatMeta => {
  const attrs =
    contentAttributes && typeof contentAttributes === "object"
      ? (contentAttributes as Record<string, unknown>)
      : {}
  const reply =
    attrs.replyTo && typeof attrs.replyTo === "object"
      ? (attrs.replyTo as Record<string, unknown>)
      : null
  return {
    formatted: attrs.format === "html",
    replyTo:
      reply && str(reply.id)
        ? {
            id: String(reply.id),
            createdAt: String(reply.createdAt ?? ""),
            text: String(reply.text ?? ""),
            out: reply.out === true,
          }
        : null,
    replyQuote: str(attrs.replyQuote),
    transcript: str(attrs.transcript),
    edited: attrs.edited === true,
    forwardedFrom: str(attrs.forwardedFrom),
  }
}
