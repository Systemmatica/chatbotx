"use client"

import {
  richTextToTelegramHtml,
  type SendTextStepSchema,
} from "@chatbotx.io/flow-config"
import { Card, CardContent } from "@chatbotx.io/ui/components/ui/card"
import { useMemo } from "react"
import { ChannelFormattedText } from "@/components/channel-formatted-text"
import { replaceCouponVariableTokensWithLabels } from "@/components/tiptap/extensions/variable-injection/mention"
import { useBotFieldTokenLabels } from "@/components/tiptap/use-bot-field-token-labels"
import { useCouponTopicOptions } from "@/features/coupons/provider/use-coupon-topic-options"
import { ButtonGroupViewer } from "../button/viewer"

type SendTextStepViewerProps = {
  data: SendTextStepSchema
  /** The node's channel; decides which formatting the preview shows. */
  channel?: string
}

const SendTextStepViewer = (props: SendTextStepViewerProps) => {
  const { data, channel } = props
  const { labelById } = useCouponTopicOptions()
  const couponSubstituted = useMemo(
    () => replaceCouponVariableTokensWithLabels(data.text, labelById),
    [data.text, labelById],
  )
  const previewText = useBotFieldTokenLabels(couponSubstituted)
  // "v2" is stored markup: render the same tag set Telegram's HTML parse_mode
  // uses; every text node is escaped by the renderer itself.
  const isRichText = data.version === "v2"
  const richHtml = useMemo(
    () => (isRichText ? richTextToTelegramHtml(previewText, "v2") : ""),
    [isRichText, previewText],
  )

  return (
    <Card className="overflow-hidden p-0">
      <CardContent className="p-0">
        {isRichText ? (
          <p
            className="wrap-anywhere whitespace-pre-line bg-gray-200 px-4 py-2 dark:bg-neutral-600"
            // biome-ignore lint/security/noDangerouslySetInnerHtml: richTextToTelegramHtml only emits the closed b/i/s/code/a subset with escaped text nodes.
            dangerouslySetInnerHTML={{ __html: richHtml }}
          />
        ) : (
          <p className="wrap-anywhere whitespace-pre-line bg-gray-200 px-4 py-2 dark:bg-neutral-600">
            <ChannelFormattedText channel={channel} text={previewText} />
          </p>
        )}
        {data.buttons.length > 0 && <ButtonGroupViewer data={data.buttons} />}
      </CardContent>
    </Card>
  )
}

export default SendTextStepViewer
