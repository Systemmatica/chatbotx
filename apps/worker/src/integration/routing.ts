import {
  type ConversationAttributes,
  channelTypes,
} from "@chatbotx.io/database/partials"
import type { ConversationModel } from "@chatbotx.io/database/types"

type IncomingRoutingDecision =
  | { type: "none" }
  | {
      type: "challenge"
      conversation: ConversationModel
      challenge: NonNullable<ConversationAttributes["challenge"]>
    }
  | {
      type: "automatedResponse"
      conversation: ConversationModel
      // A bot command (e.g. "/start") arrived while a challenge was pending:
      // the caller clears the challenge so the command restarts the bot
      // instead of being stored as the answer.
      clearsChallenge?: boolean
    }
  | { type: "handoffReentry"; conversation: ConversationModel }
  // The contact sent actionable input but a human handles the conversation
  // (bot disabled): no bot reacts, staff may need to be told. A text outside a
  // pending challenge is `handoffReentry` instead, which is human mode too.
  | { type: "humanMode"; conversation: ConversationModel }

// Telegram-style bot command: "/start", "/help@my_bot", "/start payload".
const BOT_COMMAND_RE = /^\/[A-Za-z0-9_]{1,32}(@[A-Za-z0-9_]+)?(\s|$)/

export const isBotCommand = (text: string | null | undefined): boolean =>
  typeof text === "string" && BOT_COMMAND_RE.test(text.trim())

export function getPendingChallenge(conversation: ConversationModel) {
  return (
    conversation.additionalAttributes as ConversationAttributes | undefined
  )?.challenge
}

// A story mention is answered by its own automations only when nothing else
// owns the reply: a pending challenge (e.g. Get User Data waiting for a photo)
// must still receive the mention's media, and a paused bot (a human owns the
// thread) must stay silent. In both cases the mention takes the normal route.
export async function shouldRunStoryMentionAutomation(props: {
  conversation: ConversationModel
  isConversationActive: (conversation: ConversationModel) => Promise<boolean>
}): Promise<boolean> {
  if (getPendingChallenge(props.conversation)) {
    return false
  }
  return await props.isConversationActive(props.conversation)
}

/**
 * On a voice call only a pending Get User Data question (`step` challenge)
 * consumes what the caller says or keys in; nothing else starts automation
 * (no keyword/AI reply, no handoff re-entry, no quick-reply retry). Menu keys
 * arrive as quick-reply actions and are routed by their own handler.
 */
function resolveVoiceRouting(
  conversation: ConversationModel,
  isActive: boolean,
): IncomingRoutingDecision {
  const challenge = getPendingChallenge(conversation)
  if (isActive && challenge?.type === "step") {
    return { type: "challenge", conversation, challenge }
  }
  return { type: "none" }
}

export async function resolveIncomingTextRouting(props: {
  conversation: ConversationModel
  /** The inbox channel; `voice` follows its own rule (see `resolveVoiceRouting`). */
  channel?: string
  // A pending challenge (e.g. Get User Data) accepts any actionable reply —
  // text, an uploaded attachment, or a shared location.
  hasActionableInput: boolean
  // Automated (AI) responses stay text-driven only…
  hasText: boolean
  // The message text, used to let bot commands override a pending challenge.
  text?: string | null
  // …except an image/video/audio, which may still match a Keyword condition.
  hasKeywordMedia?: boolean
  isConversationActive: (conversation: ConversationModel) => Promise<boolean>
}): Promise<IncomingRoutingDecision> {
  if (!props.hasActionableInput) {
    return { type: "none" }
  }

  const conversation = props.conversation
  if (props.channel === channelTypes.enum.voice) {
    return resolveVoiceRouting(
      conversation,
      await props.isConversationActive(conversation),
    )
  }
  if (!(await props.isConversationActive(conversation))) {
    if (props.hasText && !getPendingChallenge(conversation)) {
      return { type: "handoffReentry", conversation }
    }
    return { type: "humanMode", conversation }
  }

  const challenge = getPendingChallenge(conversation)
  if (challenge) {
    if (props.hasText && isBotCommand(props.text)) {
      return { type: "automatedResponse", conversation, clearsChallenge: true }
    }
    return { type: "challenge", conversation, challenge }
  }

  if (!(props.hasText || props.hasKeywordMedia)) {
    return { type: "none" }
  }

  return { type: "automatedResponse", conversation }
}
