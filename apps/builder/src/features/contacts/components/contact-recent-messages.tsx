"use client"

import { cn } from "@chatbotx.io/ui/lib/utils"
import { Loader2Icon } from "lucide-react"
import { useTranslations } from "next-intl"
import { useCallback, useEffect, useRef, useState } from "react"
import {
  isOtherDay,
  TgBubble,
  TgDateSeparator,
} from "@/features/messages/components/tg-bubble"
import type { ListMessagesResponse } from "@/features/messages/schema/query"
import { useVisibleInterval } from "@/hooks/use-visible-interval"
import { reconcileList } from "@/lib/merge-fresh"
import { client } from "@/lib/orpc/orpc"

const RECENT_MESSAGES_LIMIT = 6

type RecentMessage = ListMessagesResponse["data"][number]

const fetchRecentMessages = async (
  workspaceId: string,
  conversationId: string,
  limit: number = RECENT_MESSAGES_LIMIT,
): Promise<RecentMessage[]> => {
  const { data } = await client.messagesAPI.listMessagesAuthenticatedAPI({
    workspaceId,
    conversationId,
    perPage: limit,
  })
  return data.toSorted(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  )
}

/** A short read-only tail of the contact's chat for the side peek. */
export function ContactRecentMessages({
  workspaceId,
  conversationId,
  limit = RECENT_MESSAGES_LIMIT,
  title,
  listClassName,
  fullText = false,
  contactName,
}: {
  workspaceId: string
  conversationId: string | null | undefined
  /** How many of the latest messages to show. */
  limit?: number
  /** Section heading; `null` hides it. */
  title?: string | null
  /** e.g. a max height: the list then scrolls and starts at the newest. */
  listClassName?: string
  /** Show whole messages instead of four lines. */
  fullText?: boolean
  /** Name shown on quotes of the contact's messages. */
  contactName?: string
}) {
  const t = useTranslations()
  const [messages, setMessages] = useState<RecentMessage[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setMessages(null)
    setFailed(false)
    if (!conversationId) {
      return
    }
    let ignore = false
    fetchRecentMessages(workspaceId, conversationId, limit)
      .then((data) => {
        if (!ignore) {
          setMessages(data)
        }
      })
      .catch(() => {
        if (!ignore) {
          setFailed(true)
        }
      })
    return () => {
      ignore = true
    }
  }, [workspaceId, conversationId, limit])

  // Background refresh once loaded: no spinner, and a response for a chat no
  // longer shown is dropped.
  const shownConversationIdRef = useRef(conversationId)
  shownConversationIdRef.current = conversationId
  const refresh = useCallback(async () => {
    if (!conversationId) {
      return
    }
    const data = await fetchRecentMessages(workspaceId, conversationId, limit)
    if (shownConversationIdRef.current !== conversationId) {
      return
    }
    setMessages((previous) =>
      previous === null ? previous : reconcileList(previous, data, (m) => m.id),
    )
  }, [workspaceId, conversationId, limit])
  useVisibleInterval(refresh, undefined, {
    enabled: Boolean(conversationId) && messages !== null && !failed,
  })

  // A scrollable list opens at the newest message.
  const listRef = useRef<HTMLOListElement>(null)
  const lastId = messages?.at(-1)?.id
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll when the newest message changes
  useEffect(() => {
    const list = listRef.current
    if (list) {
      list.scrollTop = list.scrollHeight
    }
  }, [lastId])

  let body: React.ReactNode
  if (!conversationId) {
    body = <Empty>{t("contactPeek.noConversation")}</Empty>
  } else if (failed) {
    body = <Empty>{t("messages.errorLoadingData")}</Empty>
  } else if (messages === null) {
    body = (
      <div className="flex justify-center py-4">
        <Loader2Icon className="size-4 animate-spin text-muted-foreground" />
      </div>
    )
  } else if (messages.length === 0) {
    body = <Empty>{t("contactPeek.noMessages")}</Empty>
  } else {
    body = (
      <ol
        className={cn(
          "flex flex-col gap-1 overflow-y-auto rounded-lg bg-chat-bg p-2",
          listClassName,
        )}
        ref={listRef}
      >
        {messages.map((message, index) => (
          <li className="flex flex-col" key={message.id}>
            {fullText &&
              isOtherDay(messages[index - 1]?.createdAt, message.createdAt) && (
                <TgDateSeparator date={message.createdAt} />
              )}
            {message.messageType === "activity" ? (
              <p className="self-center px-2 text-muted-foreground text-xs italic">
                {message.text}
              </p>
            ) : (
              <TgBubble
                clamp={!fullText}
                contactName={contactName}
                message={message}
                size={fullText ? "md" : "sm"}
              />
            )}
          </li>
        ))}
      </ol>
    )
  }

  return (
    <section className="flex flex-col gap-2">
      {title === null ? null : (
        <h3 className="font-medium text-sm">
          {title ?? t("contactPeek.recentMessages")}
        </h3>
      )}
      {body}
    </section>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-2 text-muted-foreground text-xs">{children}</p>
}
