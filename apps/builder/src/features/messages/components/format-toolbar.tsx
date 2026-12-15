"use client"

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@chatbotx.io/ui/components/ui/tooltip"
import {
  BoldIcon,
  CodeIcon,
  ItalicIcon,
  LinkIcon,
  type LucideIcon,
  StrikethroughIcon,
  TextQuoteIcon,
  UnderlineIcon,
} from "lucide-react"
import { useTranslations } from "next-intl"
import type { KeyboardEvent, RefObject } from "react"

/**
 * Telegram-style text formatting for the message box. The text keeps the
 * same HTML subset Telegram uses (b, i, u, s, code, a, blockquote), which the
 * inbox renders and the outreach sync sends with parse_mode HTML.
 */
type FormatKind = "b" | "i" | "u" | "s" | "code" | "blockquote" | "link"

const FORMATS: {
  kind: FormatKind
  icon: LucideIcon
  /** Shortcut with Cmd (Mac) or Ctrl. */
  key: string
  shift?: boolean
}[] = [
  { kind: "b", icon: BoldIcon, key: "b" },
  { kind: "i", icon: ItalicIcon, key: "i" },
  { kind: "u", icon: UnderlineIcon, key: "u" },
  { kind: "s", icon: StrikethroughIcon, key: "x", shift: true },
  { kind: "code", icon: CodeIcon, key: "m", shift: true },
  { kind: "blockquote", icon: TextQuoteIcon, key: ".", shift: true },
  { kind: "link", icon: LinkIcon, key: "k" },
]

const MAC_PLATFORM = /Mac/i

const escapeAttr = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll('"', "&quot;")

/** Wrap the textarea selection in the tag; returns the new value. */
export function applyFormat(
  textarea: HTMLTextAreaElement,
  kind: FormatKind,
  promptForUrl: () => string | null,
  linkPlaceholder = "link",
): string | null {
  const { selectionStart: start, selectionEnd: end, value } = textarea
  const selected = value.slice(start, end)
  let open = `<${kind}>`
  let close = `</${kind}>`
  if (kind === "link") {
    const url = promptForUrl()
    if (!url) {
      return null
    }
    open = `<a href="${escapeAttr(url.trim())}">`
    close = "</a>"
  }
  const inner = selected || (kind === "link" ? linkPlaceholder : "")
  const next = `${value.slice(0, start)}${open}${inner}${close}${value.slice(end)}`
  const caret = start + open.length
  requestAnimationFrame(() => {
    textarea.focus()
    textarea.setSelectionRange(caret, caret + inner.length)
  })
  return next
}

/** Handles the formatting shortcuts; true when the key was consumed. */
export function handleFormatShortcut(
  event: KeyboardEvent<HTMLTextAreaElement>,
  onFormat: (kind: FormatKind) => void,
): boolean {
  if (!(event.metaKey || event.ctrlKey) || event.altKey) {
    return false
  }
  const key = event.key.toLowerCase()
  const format = FORMATS.find(
    (f) => f.key === key && !!f.shift === event.shiftKey,
  )
  if (!format) {
    return false
  }
  event.preventDefault()
  onFormat(format.kind)
  return true
}

/** Shortcut handler bound to the same prompt and labels as the toolbar. */
export function useFormatShortcuts(
  textareaRef: RefObject<HTMLTextAreaElement | null>,
  onChange: (value: string) => void,
) {
  const t = useTranslations("messages.format")
  return (event: KeyboardEvent<HTMLTextAreaElement>) =>
    handleFormatShortcut(event, (kind) => {
      const textarea = textareaRef.current
      if (!textarea) {
        return
      }
      const next = applyFormat(
        textarea,
        kind,
        // biome-ignore lint/suspicious/noAlert: a one-field URL ask, like Telegram's link dialog
        () => window.prompt(t("linkPrompt"), "https://"),
        t("linkText"),
      )
      if (next !== null) {
        onChange(next)
      }
    })
}

export function FormatToolbar(props: {
  textareaRef: RefObject<HTMLTextAreaElement | null>
  onChange: (value: string) => void
}) {
  const { textareaRef, onChange } = props
  const t = useTranslations("messages.format")
  const isMac =
    typeof navigator !== "undefined" && MAC_PLATFORM.test(navigator.platform)
  const mod = isMac ? "⌘" : "Ctrl+"

  const run = (kind: FormatKind) => {
    const textarea = textareaRef.current
    if (!textarea) {
      return
    }
    const next = applyFormat(
      textarea,
      kind,
      // biome-ignore lint/suspicious/noAlert: a one-field URL ask, like Telegram's link dialog
      () => window.prompt(t("linkPrompt"), "https://"),
      t("linkText"),
    )
    if (next !== null) {
      onChange(next)
    }
  }

  return (
    <div className="flex items-center">
      {FORMATS.map((format) => (
        <Tooltip key={format.kind}>
          <TooltipTrigger
            render={
              <button
                aria-label={t(format.kind)}
                className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                onClick={() => run(format.kind)}
                // Keep the selection in the textarea.
                onMouseDown={(event) => event.preventDefault()}
                type="button"
              />
            }
          >
            <format.icon className="size-3.5" />
          </TooltipTrigger>
          <TooltipContent>
            {t(format.kind)} ({mod}
            {format.shift ? "Shift+" : ""}
            {format.key.toUpperCase()})
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}

export type { FormatKind }
