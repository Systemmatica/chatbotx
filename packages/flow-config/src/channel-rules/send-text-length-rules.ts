import { type ChannelType, channelTypes } from "@chatbotx.io/utils/channel"
import type { z } from "zod"
import { getVisibleTextLength } from "../rich-text/renderers"
import type { ButtonStepProps } from "../steps/button"
import type { SendTextStepVersionSchema } from "../steps/send-text"
import { flowValidationCodes } from "../validation-codes"
import { CHANNEL_FLOW_POLICIES } from "./policies"

export const SEND_TEXT_MAX = Math.max(
  ...Object.values(CHANNEL_FLOW_POLICIES).map((policy) => policy.limits.text),
)

export type SendTextLengthLimits = {
  buttonLabel: number
  quickReplyLabel: number
  text: number
}

export const resolveChannelKey = (
  channel: string | null | undefined,
): ChannelType => {
  const parsed = channelTypes.safeParse(channel)

  return parsed.success ? parsed.data : channelTypes.enum.omnichannel
}

export const resolveSendTextLengthLimits = (props: {
  channel: string | null | undefined
  hasButtons?: boolean
  hasQuickReplies?: boolean
}): SendTextLengthLimits => {
  const channel = resolveChannelKey(props.channel)
  const policy = CHANNEL_FLOW_POLICIES[channel]
  const isCardTitle =
    policy.limits.cardTitle !== undefined &&
    (props.hasButtons === true || props.hasQuickReplies === true)

  return {
    buttonLabel: policy.limits.buttonLabel,
    quickReplyLabel: policy.limits.buttonLabel,
    text: isCardTitle
      ? (policy.limits.cardTitle ?? policy.limits.text)
      : policy.limits.text,
  }
}

export const refineSendTextLengthForChannel =
  (channel: ChannelType) =>
  (
    step: {
      text: string
      buttons: ButtonStepProps[]
      version?: SendTextStepVersionSchema
    },
    ctx: z.RefinementCtx,
  ): void => {
    // `v2` rich text is measured without its markup.
    const length = getVisibleTextLength(step.text, step.version)

    if (
      length > SEND_TEXT_MAX ||
      length <= CHANNEL_FLOW_POLICIES[channel].limits.text
    ) {
      return
    }

    ctx.addIssue({
      code: "custom",
      message: flowValidationCodes.sendTextTooLongForChannel,
      path: ["text"],
    })
  }
