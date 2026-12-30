"use client"

import {
  buttonContainers,
  resolveSendTextLengthLimits,
  sendTextStepVersions,
} from "@chatbotx.io/flow-config"
import { useWatch } from "react-hook-form"
import { RichTextEditorField } from "@/components/tiptap/rich-text-editor-field"
import { TiptapEditorField } from "@/components/tiptap/tiptap-editor-field"
import { ButtonGroupEditor } from "../button/editor"
import { TiktokTitleNotice } from "./tiktok-title-notice"

type SendTextStepEditorProps = {
  parentName: string
}

const SendTextStepEditor = (props: SendTextStepEditorProps) => {
  const { parentName } = props

  // Watched rather than read: the budget shown must follow the node's channel
  // and, on TikTok, whether the message is sent as a card — all change while
  // editing. Quick replies are watched at the form root because they belong to
  // the node, not the step, yet they turn the message into the same 40-char
  // card title that the step's own buttons do.
  const channel = useWatch({ name: "beforeStep.channel" })
  const buttons = useWatch({ name: `${parentName}.buttons` })
  const quickReplies = useWatch({ name: "quickReplies" })
  const version = useWatch({ name: `${parentName}.version` })

  const limits = resolveSendTextLengthLimits({
    channel,
    hasButtons: (buttons?.length ?? 0) > 0,
    hasQuickReplies: (quickReplies?.length ?? 0) > 0,
  })

  return (
    <div className="items-center justify-center overflow-hidden rounded-lg">
      <div className="bg-secondary px-3 py-2">
        {version === sendTextStepVersions.enum.v2 ? (
          // Rich text is stored as markup, which the plain editor below would
          // show as raw tags.
          <RichTextEditorField
            includeBotFieldVariables
            includeCouponVariables
            includePipelineVariables
            includePostCommentVariables
            maxLength={limits.text}
            name={`${parentName}.text`}
          />
        ) : (
          <TiptapEditorField
            channel={channel}
            includeBotFieldVariables
            includeCouponVariables
            includePipelineVariables
            includePostCommentVariables
            maxLength={limits.text}
            name={`${parentName}.text`}
            textFormatting
          />
        )}
        <TiktokTitleNotice parentName={parentName} />
      </div>

      <div className="bg-slate-200 px-3 py-2 dark:bg-neutral-900">
        <ButtonGroupEditor
          container={buttonContainers.step}
          parentName={`${parentName}.buttons`}
        />
      </div>
    </div>
  )
}

export default SendTextStepEditor
