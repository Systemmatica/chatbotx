import type { ReactNode } from "react"
import {
  type FormattedNode,
  hasFormattingMarkup,
  parseFormattedText,
} from "../lib/formatted-text"

/** Web links, bare domains with a path, Telegram links and @usernames. */
const LINK_REGEX =
  /(https?:\/\/[^\s<>"]+|www\.[^\s<>"]+|t\.me\/[^\s<>"]+|(?<![\w@.])@[a-zA-Z][\w]{3,31})/g

const HAS_SCHEME = /^https?:\/\//i

const TRAILING_PUNCTUATION = /[.,;:!?)\]»"']+$/

const linkHref = (match: string): string => {
  if (match.startsWith("@")) {
    return `https://t.me/${match.slice(1)}`
  }
  return HAS_SCHEME.test(match) ? match : `https://${match}`
}

/** Plain text with every link turned into a clickable anchor, like Telegram. */
export const linkifyText = (value: string, keyPrefix: string): ReactNode[] => {
  const out: ReactNode[] = []
  let last = 0
  for (const found of value.matchAll(LINK_REGEX)) {
    const start = found.index ?? 0
    let match = found[0]
    const trailing = match.match(TRAILING_PUNCTUATION)?.[0] ?? ""
    if (trailing && !match.startsWith("@")) {
      match = match.slice(0, -trailing.length)
    }
    if (start > last) {
      out.push(value.slice(last, start))
    }
    out.push(
      <a
        className="text-bubble-accent hover:underline"
        href={linkHref(match)}
        key={`${keyPrefix}.l${start}`}
        rel="noopener noreferrer nofollow"
        target="_blank"
      >
        {match}
      </a>,
    )
    last = start + match.length
  }
  if (last === 0) {
    return [value]
  }
  if (last < value.length) {
    out.push(value.slice(last))
  }
  return out
}

const renderNodes = (
  nodes: FormattedNode[],
  keyPrefix: string,
  inLink = false,
): ReactNode[] =>
  nodes.map((node, index) => {
    const key = `${keyPrefix}.${index}`
    if (node.type === "text") {
      return inLink ? node.value : linkifyText(node.value, key)
    }
    if (node.type === "break") {
      return <br key={key} />
    }
    const children = renderNodes(node.children, key, inLink || node.tag === "a")
    switch (node.tag) {
      case "b":
        return <strong key={key}>{children}</strong>
      case "i":
        return <em key={key}>{children}</em>
      case "u":
        return <u key={key}>{children}</u>
      case "s":
        return <s key={key}>{children}</s>
      case "code":
        return (
          <code
            className="rounded bg-black/10 px-1 font-mono text-[0.9em] dark:bg-white/10"
            key={key}
          >
            {children}
          </code>
        )
      case "pre":
        return (
          <code
            className="my-1 block overflow-x-auto whitespace-pre rounded bg-black/10 px-2 py-1 font-mono text-[0.9em] dark:bg-white/10"
            key={key}
          >
            {children}
          </code>
        )
      case "blockquote":
        return (
          <span
            className="my-1 block rounded-sm border-bubble-accent border-s-[3px] bg-bubble-quote-bg px-2 py-0.5"
            key={key}
          >
            {children}
          </span>
        )
      case "spoiler":
        return (
          <span
            className="rounded-sm bg-current/15 blur-[3px] transition hover:blur-none focus:blur-none"
            key={key}
            // biome-ignore lint/a11y/noNoninteractiveTabindex: focus reveals the spoiler for keyboard users
            tabIndex={0}
          >
            {children}
          </span>
        )
      case "a":
        return node.href ? (
          <a
            className="text-bubble-accent underline-offset-2 hover:underline"
            href={node.href}
            key={key}
            rel="noopener noreferrer nofollow"
            target="_blank"
          >
            {children}
          </a>
        ) : (
          <span key={key}>{children}</span>
        )
      default:
        return <span key={key}>{children}</span>
    }
  })

/**
 * Message text with bot-sent HTML formatting (bold, links, …) rendered as
 * React elements through the allow-list parser — never as raw HTML.
 */
export const FormattedMessageText = ({ text }: { text: string }) => {
  if (!hasFormattingMarkup(text)) {
    return <>{linkifyText(text, "n")}</>
  }
  return <>{renderNodes(parseFormattedText(text), "n")}</>
}

/**
 * Text as the chat shows it: formatted when the message carries Telegram-style
 * HTML, otherwise verbatim — only links become clickable.
 */
export const ChatMessageText = ({
  text,
  formatted,
}: {
  text: string
  formatted: boolean
}) =>
  formatted ? <FormattedMessageText text={text} /> : linkifyText(text, "p")
