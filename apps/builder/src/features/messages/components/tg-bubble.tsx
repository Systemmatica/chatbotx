"use client"

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@chatbotx.io/ui/components/ui/tooltip"
import { cn } from "@chatbotx.io/ui/lib/utils"
import { format } from "date-fns"
import {
  AlertCircleIcon,
  CheckCheckIcon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  DownloadIcon,
  FileTextIcon,
  ForwardIcon,
  QuoteIcon,
  ReplyIcon,
} from "lucide-react"
import Image from "next/image"
import { useFormatter, useTranslations } from "next-intl"
import { useRef, useState } from "react"
import { toast } from "sonner"
import type { AttachmentResource } from "@/features/attachments/schema/resource"
import { useAttachmentUrl } from "@/features/attachments/utils"
import { type ChatReplyTo, readChatMeta } from "../lib/chat-meta"
import { formattedTextToPlainText } from "../lib/formatted-text"
import { ChatMessageText } from "./formatted-message-text"

/** The fields a Telegram-style bubble needs; inbox and contact card both fit. */
export type TgBubbleMessage = {
  id: string
  text: string | null
  messageType: string
  createdAt: Date | string
  contentAttributes?: unknown
  attachments?: AttachmentResource[] | null
  deletedAt?: Date | string | null
  sendError?: string | null
  sourceId?: string | null
}

type TgBubbleProps = {
  message: TgBubbleMessage
  /** Name shown on quotes of the contact's own messages. */
  contactName?: string
  /** Compact text for narrow places (hover preview). */
  size?: "md" | "sm"
  /** Cut long texts to four lines (previews). */
  clamp?: boolean
  onReply?: () => void
  onQuoteReply?: (quote: string) => void
  onJumpTo?: (messageId: string) => void
}

const SIZE_TEXT = {
  md: "text-[15px] leading-[1.38]",
  sm: "text-[13px] leading-snug",
} as const

export function TgBubble(props: TgBubbleProps) {
  const {
    message,
    contactName,
    size = "md",
    clamp = false,
    onReply,
    onQuoteReply,
    onJumpTo,
  } = props
  const t = useTranslations("messages.tg")
  const textRef = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState("")

  const out = message.messageType === "outgoing"
  const meta = readChatMeta(message.contentAttributes)
  const isDeleted = message.deletedAt != null
  const text = message.text ?? ""
  const attachments = isDeleted ? [] : (message.attachments ?? [])
  const time = format(new Date(message.createdAt), "HH:mm")

  const rememberSelection = () => {
    const selection = window.getSelection()
    const node = selection?.anchorNode
    if (
      selection &&
      node &&
      textRef.current?.contains(node) &&
      selection.toString().trim()
    ) {
      setSelected(selection.toString().trim())
    } else {
      setSelected("")
    }
  }

  const copyText = async () => {
    await navigator.clipboard.writeText(
      meta.formatted ? formattedTextToPlainText(text) : text,
    )
    toast.success(t("copied"))
  }

  const hasActions = !isDeleted && (onReply || onQuoteReply || text)

  return (
    <div
      className={cn(
        "group/tg flex w-full items-end gap-1",
        out ? "flex-row-reverse" : "flex-row",
      )}
      id={`msg-${message.id}`}
    >
      <div
        className={cn(
          "relative min-w-0 max-w-[min(78%,560px)] rounded-2xl px-2.5 pt-1.5 pb-1 shadow-[0_1px_1px_rgb(0_0_0/0.12)]",
          SIZE_TEXT[size],
          out
            ? "rounded-br-md bg-bubble-out text-bubble-out-fg"
            : "rounded-bl-md bg-bubble-in text-bubble-in-fg",
          isDeleted && "opacity-60",
        )}
      >
        {meta.forwardedFrom && (
          <div className="mb-0.5 flex items-center gap-1 text-bubble-accent text-xs">
            <ForwardIcon className="size-3" />
            {t("forwardedFrom", { name: meta.forwardedFrom })}
          </div>
        )}
        {meta.replyTo && (
          <ReplyQuote
            contactName={contactName}
            onJumpTo={onJumpTo}
            quote={meta.replyQuote}
            replyTo={meta.replyTo}
          />
        )}
        {attachments.length > 0 && (
          <div className="-mx-1 mb-1 flex flex-col gap-1">
            {attachments.map((attachment) => (
              <TgAttachment attachment={attachment} key={attachment.id} />
            ))}
          </div>
        )}
        {meta.transcript && (
          <div className="mb-1 rounded-md bg-bubble-quote-bg px-2 py-1 text-[0.92em] italic">
            {meta.transcript}
          </div>
        )}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: selection is read on mouseup to offer a quoted reply */}
        <div
          className={cn(
            "wrap-break-word whitespace-pre-wrap",
            clamp && "line-clamp-4",
          )}
          onMouseUp={onQuoteReply ? rememberSelection : undefined}
          ref={textRef}
        >
          {isDeleted ? (
            <span className="text-[0.9em] italic">{t("deleted")}</span>
          ) : (
            text && <ChatMessageText formatted={meta.formatted} text={text} />
          )}
          <span className="invisible inline-block w-14" />
        </div>
        <span className="absolute end-2.5 bottom-1 flex items-center gap-0.5 text-[11px] text-bubble-meta">
          {meta.edited && <span>{t("edited")}</span>}
          <span>{time}</span>
          {out && <DeliveryMark message={message} />}
        </span>
      </div>

      {hasActions && (
        <div className="mb-1 flex flex-none items-center gap-0.5 opacity-0 transition-opacity group-hover/tg:opacity-100">
          {onReply && (
            <BubbleAction
              icon={ReplyIcon}
              label={t("reply")}
              onClick={onReply}
            />
          )}
          {onQuoteReply && selected && (
            <BubbleAction
              icon={QuoteIcon}
              label={t("quoteReply")}
              onClick={() => onQuoteReply(selected)}
            />
          )}
          {text && (
            <BubbleAction
              icon={CopyIcon}
              label={t("copy")}
              onClick={copyText}
            />
          )}
        </div>
      )}
    </div>
  )
}

function BubbleAction(props: {
  icon: typeof ReplyIcon
  label: string
  onClick: () => void
}) {
  const { icon: Icon, label, onClick } = props
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            aria-label={label}
            className="flex size-7 items-center justify-center rounded-full bg-background/80 text-muted-foreground shadow-xs hover:text-foreground"
            onClick={onClick}
            // Keep the text selection alive for the quote button.
            onMouseDown={(event) => event.preventDefault()}
            type="button"
          />
        }
      >
        <Icon className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function DeliveryMark({ message }: { message: TgBubbleMessage }) {
  const t = useTranslations("messages.tg")
  const attrs = (message.contentAttributes ?? {}) as { read?: boolean }
  if (message.sendError) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={<AlertCircleIcon className="size-3.5 text-destructive" />}
        />
        <TooltipContent>{message.sendError}</TooltipContent>
      </Tooltip>
    )
  }
  if (!message.sourceId) {
    return (
      <Tooltip>
        <TooltipTrigger render={<ClockIcon className="size-3" />} />
        <TooltipContent>{t("pending")}</TooltipContent>
      </Tooltip>
    )
  }
  return attrs.read ? (
    <CheckCheckIcon aria-label={t("read")} className="size-3.5" />
  ) : (
    <CheckIcon aria-label={t("sent")} className="size-3.5" />
  )
}

function ReplyQuote(props: {
  replyTo: ChatReplyTo
  quote: string | null
  contactName?: string
  onJumpTo?: (messageId: string) => void
}) {
  const { replyTo, quote, contactName, onJumpTo } = props
  const t = useTranslations("messages.tg")
  const author = replyTo.out ? t("you") : (contactName ?? t("contact"))
  return (
    <button
      className="mb-1 flex w-full min-w-0 flex-col rounded-md border-bubble-accent border-s-[3px] bg-bubble-quote-bg px-2 py-0.5 text-start text-[0.88em] disabled:cursor-default"
      disabled={!onJumpTo}
      onClick={() => onJumpTo?.(replyTo.id)}
      type="button"
    >
      <span className="font-medium text-bubble-accent">{author}</span>
      <span className="line-clamp-2 opacity-80">
        {quote ? `«${quote}»` : replyTo.text || t("attachment")}
      </span>
    </button>
  )
}

function TgAttachment({ attachment }: { attachment: AttachmentResource }) {
  const url = useAttachmentUrl(attachment)
  const t = useTranslations("messages.tg")
  const name = attachment.name || t("file")

  if (url && attachment.fileType === "image") {
    return (
      <a href={url} rel="noopener noreferrer" target="_blank">
        {attachment.width && attachment.height ? (
          <Image
            alt={name}
            className="max-h-96 w-full rounded-xl object-cover"
            height={attachment.height}
            src={url}
            width={attachment.width}
          />
        ) : (
          // biome-ignore lint/performance/noImgElement: unknown size, keep the natural aspect ratio
          <img
            alt={name}
            className="h-auto max-h-96 w-full rounded-xl object-cover"
            height={360}
            src={url}
            width={480}
          />
        )}
      </a>
    )
  }
  if (url && attachment.fileType === "video") {
    return (
      // biome-ignore lint/a11y/useMediaCaption: user video, no captions available
      <video className="max-h-96 w-full rounded-xl" controls preload="metadata">
        <source src={url} type={attachment.mimeType} />
      </video>
    )
  }
  if (url && attachment.fileType === "audio") {
    return (
      // biome-ignore lint/a11y/useMediaCaption: voice message, transcript shown below
      <audio className="h-10 w-64 max-w-full" controls preload="metadata">
        <source src={url} type={attachment.mimeType} />
      </audio>
    )
  }
  return (
    <a
      className="flex items-center gap-2.5 rounded-xl px-1 py-1 hover:bg-black/5"
      download={name}
      href={url ?? undefined}
      rel="noopener noreferrer"
      target="_blank"
    >
      <span className="flex size-10 flex-none items-center justify-center rounded-full bg-bubble-accent text-white">
        {url ? (
          <DownloadIcon className="size-4" />
        ) : (
          <FileTextIcon className="size-4" />
        )}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium text-[0.95em]">{name}</span>
        {attachment.size ? (
          <span className="text-bubble-meta text-xs">
            {attachment.size > 1024 * 1024
              ? t("sizeMb", {
                  value: (attachment.size / 1024 / 1024).toFixed(1),
                })
              : t("sizeKb", {
                  value: Math.max(1, Math.round(attachment.size / 1024)),
                })}
          </span>
        ) : null}
      </span>
    </a>
  )
}

/** Centered day pill between messages of different days. */
export function TgDateSeparator({ date }: { date: Date | string }) {
  const t = useTranslations("messages.tg")
  const formatter = useFormatter()
  const day = new Date(date)
  const today = new Date()
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000)
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString()
  let label = formatter.dateTime(day, {
    day: "numeric",
    month: "long",
    ...(day.getFullYear() === today.getFullYear() ? {} : { year: "numeric" }),
  })
  if (same(day, today)) {
    label = t("today")
  } else if (same(day, yesterday)) {
    label = t("yesterday")
  }
  return (
    <div className="flex justify-center py-1.5">
      <span className="rounded-full bg-bubble-date-bg px-2.5 py-0.5 font-medium text-[13px] text-white">
        {label}
      </span>
    </div>
  )
}

export const isOtherDay = (
  a: Date | string | undefined,
  b: Date | string,
): boolean => !a || new Date(a).toDateString() !== new Date(b).toDateString()
