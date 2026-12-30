import type { BaseConfig, SecretTextAuthValue } from "@chatbotx.io/sdk"
import { z } from "zod"

export type TelegramConfig = BaseConfig & {
  webhookSecretToken?: string
  botId?: string
  stateParams?: {
    workspaceId: string
  }
}

export type TelegramAuthValue = SecretTextAuthValue

export type TelegramActions = {
  connect: (props: { botToken: string }) => Promise<{
    id: string
    username: string
  }>
  registerWebhook: (props: {
    botToken: string
    webhookUrl: string
    secretToken?: string
  }) => Promise<void>
}

// ─── Telegram entity schemas ─────────────────────────────────────────────────

export const telegramUserSchema = z.object({
  id: z.number(),
  is_bot: z.boolean(),
  first_name: z.string(),
  last_name: z.string().optional(),
  username: z.string().optional(),
  language_code: z.string().optional(),
})
export type TelegramUser = z.infer<typeof telegramUserSchema>

export const telegramChatSchema = z.object({
  id: z.number(),
  type: z.enum(["private", "group", "supergroup", "channel"]).or(z.string()),
  title: z.string().optional(),
  username: z.string().optional(),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  /** Only present on `getChat` (ChatFullInfo) for private chats. */
  bio: z.string().optional(),
  /** Only present on `getChat` (ChatFullInfo); respects the user's privacy. */
  photo: z
    .object({
      small_file_id: z.string(),
      small_file_unique_id: z.string().optional(),
      big_file_id: z.string(),
      big_file_unique_id: z.string().optional(),
    })
    .optional(),
})
export type TelegramChat = z.infer<typeof telegramChatSchema>

export const telegramPhotoSizeSchema = z.object({
  file_id: z.string(),
  file_unique_id: z.string(),
  width: z.number(),
  height: z.number(),
  file_size: z.number().optional(),
})
export type TelegramPhotoSize = z.infer<typeof telegramPhotoSizeSchema>

export const telegramFileSchema = z.object({
  file_id: z.string(),
  file_unique_id: z.string(),
  file_size: z.number().optional(),
  file_name: z.string().optional(),
  mime_type: z.string().optional(),
})
export type TelegramFile = z.infer<typeof telegramFileSchema>

// A static sticker is a .webp, `is_video` a .webm and `is_animated` a Lottie
// .tgs that no browser renders — only its `thumbnail` can be shown for that one.
export const telegramStickerSchema = z.object({
  file_id: z.string(),
  file_unique_id: z.string(),
  width: z.number(),
  height: z.number(),
  is_animated: z.boolean().optional(),
  is_video: z.boolean().optional(),
  thumbnail: telegramPhotoSizeSchema.optional(),
})
export type TelegramSticker = z.infer<typeof telegramStickerSchema>

// Telegram "round" video message (video circle). Unlike `video`, the Bot API
// never sends `file_name` or `mime_type` for it — it is always a square mp4
// (`length` = side/diameter in px, not width/height). See incoming-message.ts
// for how the missing mime type is handled.
export const telegramVideoNoteSchema = z.object({
  file_id: z.string(),
  file_unique_id: z.string(),
  length: z.number(),
  duration: z.number(),
  file_size: z.number().optional(),
})
export type TelegramVideoNote = z.infer<typeof telegramVideoNoteSchema>

// A contact shared via a `request_contact` reply-keyboard button, or an
// address-book contact the user chose to forward. `user_id` is only present
// when the shared contact has a Telegram account; it lets the incoming
// handler tell "the sender shared their own number" apart from "the sender
// shared someone else's contact card" (see incoming-message.ts).
export const telegramContactSchema = z.object({
  phone_number: z.string(),
  first_name: z.string(),
  last_name: z.string().optional(),
  user_id: z.number().optional(),
  vcard: z.string().optional(),
})
export type TelegramContact = z.infer<typeof telegramContactSchema>

// Kinds the inbox cannot render: only their presence is read, so the payload is kept opaque.
const opaquePayloadSchema = z.record(z.string(), z.unknown()).optional()

export const telegramMessageSchema = z.object({
  message_id: z.number(),
  from: telegramUserSchema.optional(),
  chat: telegramChatSchema,
  date: z.number(),
  text: z.string().optional(),
  caption: z.string().optional(),
  photo: z.array(telegramPhotoSizeSchema).optional(),
  document: telegramFileSchema.optional(),
  audio: telegramFileSchema.optional(),
  video: telegramFileSchema.optional(),
  video_note: telegramVideoNoteSchema.optional(),
  voice: telegramFileSchema.optional(),
  /** A GIF (sent as mp4). Telegram also fills `document` for the same file. */
  animation: telegramFileSchema.optional(),
  sticker: telegramStickerSchema.optional(),
  contact: telegramContactSchema.optional(),
  venue: opaquePayloadSchema,
  location: opaquePayloadSchema,
  poll: opaquePayloadSchema,
  dice: opaquePayloadSchema,
  /**
   * Set on a message in a business account's private chat (Telegram
   * Business): the connection the bot must pass to reply in that chat.
   */
  business_connection_id: z.string().optional(),
  /** The bot that sent this business message on the account's behalf. */
  sender_business_bot: telegramUserSchema.optional(),
})
export type TelegramMessage = z.infer<typeof telegramMessageSchema>

export const telegramCallbackQuerySchema = z.object({
  id: z.string(),
  from: telegramUserSchema,
  message: telegramMessageSchema.optional(),
  data: z.string().optional(),
})
export type TelegramCallbackQuery = z.infer<typeof telegramCallbackQuerySchema>

// `ChatMember` is a union keyed by `status` (creator, administrator, member,
// restricted, left, kicked); only the fields every variant shares are read.
export const telegramChatMemberSchema = z.object({
  user: telegramUserSchema,
  status: z.string(),
  // Restricted members only: whether they are still in the chat.
  is_member: z.boolean().optional(),
})
export type TelegramChatMember = z.infer<typeof telegramChatMemberSchema>

export const telegramChatMemberUpdatedSchema = z.object({
  chat: telegramChatSchema,
  from: telegramUserSchema,
  date: z.number(),
  old_chat_member: telegramChatMemberSchema,
  new_chat_member: telegramChatMemberSchema,
})
export type TelegramChatMemberUpdated = z.infer<
  typeof telegramChatMemberUpdatedSchema
>

export const telegramUpdateSchema = z.object({
  update_id: z.number(),
  message: telegramMessageSchema.optional(),
  callback_query: telegramCallbackQuerySchema.optional(),
  // The bot's own membership changed (added/promoted/removed in a group or channel).
  my_chat_member: telegramChatMemberUpdatedSchema.optional(),
  // Another member's status changed; only sent when listed in `allowed_updates`.
  chat_member: telegramChatMemberUpdatedSchema.optional(),
  // A message in a private chat of a business account the bot is connected
  // to, written by the customer or by the account owner.
  business_message: telegramMessageSchema.optional(),
})
export type TelegramUpdate = z.infer<typeof telegramUpdateSchema>

// ─── Outgoing message types ───────────────────────────────────────────────────

export type TelegramInlineKeyboardButton = {
  text: string
  callback_data?: string
  url?: string
  /** Bot API 7.11 `CopyTextButton`: a tap copies `text` (1–256 characters). */
  copy_text?: { text: string }
}

export type TelegramInlineKeyboardMarkup = {
  inline_keyboard: TelegramInlineKeyboardButton[][]
}

// A reply keyboard button. Telegram allows at most one of
// `request_contact` / `request_location` / `request_poll` per button; we
// only ever emit `request_contact` here. Unlike an inline keyboard button,
// this carries no `callback_data` — tapping it makes the client send a
// regular message (with a `contact` payload) back to the bot, it does not
// fire a callback query.
export type TelegramKeyboardButton = {
  text: string
  request_contact?: true
}

// Telegram's native reply keyboard — replaces the user's own keyboard with
// a bot-defined one. Fundamentally different object from
// `TelegramInlineKeyboardMarkup`: it is not attached "under" the message,
// it takes over the client's input area, and must be explicitly hidden
// again with `TelegramReplyKeyboardRemove` (`removeReplyKeyboard` step).
export type TelegramReplyKeyboardMarkup = {
  keyboard: TelegramKeyboardButton[][]
  resize_keyboard?: boolean
  one_time_keyboard?: boolean
}

export type TelegramReplyKeyboardRemove = {
  remove_keyboard: true
}

export type TelegramReplyMarkup =
  | TelegramInlineKeyboardMarkup
  | TelegramReplyKeyboardMarkup
  | TelegramReplyKeyboardRemove

/**
 * Where a send goes. `business_connection_id` sends on behalf of the business
 * account the bot is connected to (Telegram Business), into that account's
 * private chat with `chat_id`; without it the bot sends as itself.
 */
export type TelegramChatTarget = {
  chat_id: number | string
  business_connection_id?: string
}

// `text` / `caption` hold the author's raw text, and the senders in
// `apis/bot.ts` turn its WhatsApp-style formatting into escaped Telegram HTML
// (see `lib/format-text.ts`). The one exception: a `sendMessage` carrying
// `parse_mode` already holds final markup (rich "v2" flow steps) and is sent
// as is.
export type TelegramSendMessageRequest = TelegramChatTarget & {
  text: string
  parse_mode?: "HTML" | "Markdown" | "MarkdownV2"
  reply_markup?: TelegramReplyMarkup
}

export type TelegramSendPhotoRequest = TelegramChatTarget & {
  photo: string
  caption?: string
  reply_markup?: TelegramInlineKeyboardMarkup
}

export type TelegramSendMediaGroupRequest = TelegramChatTarget & {
  media: Array<{ type: "photo"; media: string }>
}

export type TelegramSendDocumentRequest = TelegramChatTarget & {
  document: string
  caption?: string
  reply_markup?: TelegramInlineKeyboardMarkup
}

export type TelegramSendAudioRequest = TelegramChatTarget & {
  audio: string
  caption?: string
  reply_markup?: TelegramInlineKeyboardMarkup
}

export type TelegramSendVideoRequest = TelegramChatTarget & {
  video: string
  caption?: string
  reply_markup?: TelegramInlineKeyboardMarkup
}

/** `sendVoice`: a voice message (OGG/Opus, MP3 or M4A). */
export type TelegramSendVoiceRequest = TelegramChatTarget & {
  voice: string
  caption?: string
  reply_markup?: TelegramInlineKeyboardMarkup
}

/**
 * `sendVideoNote`: a round video message. It has no caption. Telegram takes
 * a square MP4 of up to a minute, and rejects some files passed by URL.
 */
export type TelegramSendVideoNoteRequest = TelegramChatTarget & {
  video_note: string
  reply_markup?: TelegramInlineKeyboardMarkup
}

export type TelegramSendChatActionRequest = TelegramChatTarget & {
  action:
    | "typing"
    | "upload_photo"
    | "record_video"
    | "upload_video"
    | "upload_document"
}

export type TelegramApiResponse<T> = {
  ok: boolean
  result: T
}

export type TelegramBotInfo = {
  id: number
  first_name: string
  username?: string
}

/**
 * `getWebhookInfo` result.
 * Docs: https://core.telegram.org/bots/api#webhookinfo
 */
export type TelegramWebhookInfo = {
  url: string
  has_custom_certificate: boolean
  pending_update_count: number
  ip_address?: string
  last_error_date?: number
  last_error_message?: string
  last_synchronization_error_date?: number
  max_connections?: number
  allowed_updates?: string[]
}

export type TelegramGetFileResponse = {
  file_id: string
  file_unique_id: string
  file_size?: number
  file_path?: string
}
