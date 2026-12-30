import { channelTypes } from "@chatbotx.io/utils/channel"
import { refineSendTextRichText } from "../rich-text/validate"
import { sendTextStepSchema } from "../steps/send-text"
import type { ChannelValidatorMap } from "./channel-validator"
import { refineSendTextLengthForChannel } from "./send-text-length-rules"
import { refineTiktokSendTextStep } from "./tiktok-text-rules"

const richTextSendTextStepSchema = sendTextStepSchema.superRefine(
  refineSendTextRichText,
)

/**
 * Kept apart from the step's editor/viewer modules — this is imported directly
 * by `validators.ts`, which is reached from both the builder's publish schema
 * and the worker's import validation, so it must stay React-free.
 *
 * Every channel is listed because `sendTextStepSchema` alone only caps at the
 * widest limit across channels; the message length an author may actually send
 * is per channel, so each key adds its own length refinement. An override
 * replaces the base entirely (see `ChannelValidatorMap`), which is why TikTok
 * composes both of its rules here. Every channel also validates `v2` rich text
 * markup first.
 */
export const sendTextValidator = {
  [channelTypes.enum.omnichannel]: richTextSendTextStepSchema.superRefine(
    refineSendTextLengthForChannel(channelTypes.enum.omnichannel),
  ),
  [channelTypes.enum.api]: richTextSendTextStepSchema.superRefine(
    refineSendTextLengthForChannel(channelTypes.enum.api),
  ),
  [channelTypes.enum.instagram]: richTextSendTextStepSchema.superRefine(
    refineSendTextLengthForChannel(channelTypes.enum.instagram),
  ),
  [channelTypes.enum.line]: richTextSendTextStepSchema.superRefine(
    refineSendTextLengthForChannel(channelTypes.enum.line),
  ),
  [channelTypes.enum.messenger]: richTextSendTextStepSchema.superRefine(
    refineSendTextLengthForChannel(channelTypes.enum.messenger),
  ),
  [channelTypes.enum.sms]: richTextSendTextStepSchema.superRefine(
    refineSendTextLengthForChannel(channelTypes.enum.sms),
  ),
  [channelTypes.enum.smtp]: richTextSendTextStepSchema.superRefine(
    refineSendTextLengthForChannel(channelTypes.enum.smtp),
  ),
  [channelTypes.enum.telegram]: richTextSendTextStepSchema.superRefine(
    refineSendTextLengthForChannel(channelTypes.enum.telegram),
  ),
  [channelTypes.enum.threads]: richTextSendTextStepSchema.superRefine(
    refineSendTextLengthForChannel(channelTypes.enum.threads),
  ),
  [channelTypes.enum.tiktok]: richTextSendTextStepSchema
    .superRefine(refineTiktokSendTextStep)
    .superRefine(refineSendTextLengthForChannel(channelTypes.enum.tiktok)),
  [channelTypes.enum.webchat]: richTextSendTextStepSchema.superRefine(
    refineSendTextLengthForChannel(channelTypes.enum.webchat),
  ),
  [channelTypes.enum.whatsapp]: richTextSendTextStepSchema.superRefine(
    refineSendTextLengthForChannel(channelTypes.enum.whatsapp),
  ),
  [channelTypes.enum.zalo]: richTextSendTextStepSchema.superRefine(
    refineSendTextLengthForChannel(channelTypes.enum.zalo),
  ),
  [channelTypes.enum.tiktokPersonal]: richTextSendTextStepSchema.superRefine(
    refineSendTextLengthForChannel(channelTypes.enum.tiktokPersonal),
  ),
  [channelTypes.enum.zaloPersonal]: richTextSendTextStepSchema.superRefine(
    refineSendTextLengthForChannel(channelTypes.enum.zaloPersonal),
  ),
} satisfies ChannelValidatorMap
