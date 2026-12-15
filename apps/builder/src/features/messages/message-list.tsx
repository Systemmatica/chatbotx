"use client"

import { Skeleton } from "@chatbotx.io/ui/components/ui/skeleton"
import { useTranslations } from "next-intl"
import { useAction } from "next-safe-action/hooks"
import { useEffect, useRef, useState } from "react"
import {
  type GridComponents,
  Virtuoso,
  type VirtuosoHandle,
} from "react-virtuoso"
import { toast } from "sonner"
import { useWorkspaceId } from "@/hooks/routing"
import { useVisibleInterval } from "@/hooks/use-visible-interval"
import { useChatStore } from "../chat/store/chat-store-provider"
import { ConversationInfo } from "../conversations/components/conversation-info"
import { changeMessageAttributesAction } from "./actions/change-message-attributes.action"
import { deleteMessageAction } from "./actions/delete-message.action"
import { editMessageAction } from "./actions/edit-message.action"
import { MessageItem } from "./components/message-item"
import { isOtherDay, TgDateSeparator } from "./components/tg-bubble"
import type { MessageResourceWithRelations } from "./schema/resource"

const MESSAGE_LIST_PER_PAGE = 20
const START_INDEX = 100_000

export function MessageList() {
  const workspaceId = useWorkspaceId()
  const t = useTranslations()

  const {
    messages,
    conversations,
    loadMoreMessages,
    refreshActiveMessages,
    isLoadMoreMessage,
    hasNextMessagePage,
    activeConversationId,
    setReplyToMessage,
    markMessagesDeleted,
    markMessagesRestored,
    updateMessageText,
    updateMessageAttributes,
  } = useChatStore((state) => state)

  const { execute: deleteMessage } = useAction(
    deleteMessageAction.bind(null, workspaceId, activeConversationId ?? ""),
    {
      onSuccess: () => {
        toast.success(t("messages.deleteMessageSuccess"))
      },
      onError: ({ error, input }) => {
        markMessagesRestored([input.id])
        toast.error(error.serverError)
      },
    },
  )

  const { execute: editMessage } = useAction(
    editMessageAction.bind(null, workspaceId, activeConversationId ?? ""),
    {
      onSuccess: ({ data }) => {
        if (data?.messageId) {
          updateMessageText(data.messageId, data.newText, {
            newAttachmentPath: data.newAttachmentPath,
            newAttachmentPublicUrl: data.newAttachmentPublicUrl,
            newAttachmentMimeType: data.newAttachmentMimeType,
            newAttachmentWidth: data.newAttachmentWidth,
            newAttachmentHeight: data.newAttachmentHeight,
            removedAttachment: data.removedAttachment,
          })
        }
        toast.success(t("messages.editMessageSuccess"))
      },
      onError: ({ error }) => {
        toast.error(error.serverError)
      },
    },
  )

  const { execute: changeMessageAttributes } = useAction(
    changeMessageAttributesAction.bind(
      null,
      workspaceId,
      activeConversationId ?? "",
    ),
    {
      onSuccess: ({ data, input }) => {
        if (data?.messageId) {
          const current = messages.find((m) => m.id === data.messageId)
          const currentAttrs =
            (current?.attributes as {
              liked?: boolean
              hidden?: boolean
            } | null) ?? {}
          updateMessageAttributes(data.messageId, {
            liked:
              input.liked === undefined
                ? (currentAttrs.liked ?? false)
                : input.liked,
            hidden:
              input.hidden === undefined
                ? (currentAttrs.hidden ?? false)
                : input.hidden,
          })
        }
      },
      onError: ({ error }) => {
        toast.error(error.serverError)
      },
    },
  )

  const activeContact = conversations.find(
    (c) => c.id === activeConversationId,
  )?.contact
  const contactName =
    [activeContact?.firstName, activeContact?.lastName]
      .filter(Boolean)
      .join(" ") || undefined
  const virtuosoRef = useRef<VirtuosoHandle>(null)

  // Jump to the message a reply points at and flash it, like Telegram.
  const jumpTo = (messageId: string) => {
    const index = messages.findIndex((m) => m.id === messageId)
    if (index < 0) {
      toast.info(t("messages.tg.notLoaded"))
      return
    }
    const flash = () => {
      const element = document.getElementById(`msg-${messageId}`)
      if (!element) {
        return false
      }
      element.scrollIntoView({ block: "center", behavior: "smooth" })
      element.animate(
        [
          { backgroundColor: "var(--bubble-quote-bg)" },
          { backgroundColor: "transparent" },
        ],
        { duration: 1400 },
      )
      return true
    }
    if (!flash()) {
      virtuosoRef.current?.scrollToIndex({ index, align: "center" })
      setTimeout(flash, 350)
    }
  }

  const handleReplyComment = (comment: { commentId: string; text: string }) => {
    const message = messages.find((m) => m.sourceId === comment.commentId)
    if (message) {
      setReplyToMessage(message)
    }
  }

  const handleDeleteComment = ({
    id,
    createdAt,
  }: {
    id: string
    createdAt: Date
  }) => {
    markMessagesDeleted([id])
    deleteMessage({
      id,
      createdAt,
    })
  }

  const handleEditMessage = (message: {
    id: string
    createdAt: Date
    text: string
    newAttachmentPath?: string
    newAttachmentPublicUrl?: string
    newAttachmentMimeType?: string
    newAttachmentName?: string
    newAttachmentSize?: number
    removeAttachment?: boolean
  }) => {
    editMessage({
      messageId: message.id,
      createdAt: message.createdAt,
      newText: message.text,
      newAttachmentPath: message.newAttachmentPath,
      newAttachmentPublicUrl: message.newAttachmentPublicUrl,
      newAttachmentMimeType: message.newAttachmentMimeType,
      newAttachmentName: message.newAttachmentName,
      newAttachmentSize: message.newAttachmentSize,
      removeAttachment: message.removeAttachment,
    })
  }

  const handleChangeLikeState = (message: MessageResourceWithRelations) => {
    const current =
      (message.attributes as { liked?: boolean; hidden?: boolean } | null) ?? {}
    changeMessageAttributes({
      messageId: message.id,
      createdAt: message.createdAt,
      liked: !current.liked,
    })
  }

  const handleChangeHideState = (message: MessageResourceWithRelations) => {
    const current =
      (message.attributes as { liked?: boolean; hidden?: boolean } | null) ?? {}
    changeMessageAttributes({
      messageId: message.id,
      createdAt: message.createdAt,
      hidden: !current.hidden,
    })
  }

  // Messages can land in the database without a realtime event (outside
  // syncs such as the Telegram bridge): pick them up while the chat is open.
  useVisibleInterval(
    () => refreshActiveMessages(workspaceId, MESSAGE_LIST_PER_PAGE),
    undefined,
    { enabled: Boolean(activeConversationId) },
  )

  const [firstItemIndex, setFirstItemIndex] = useState(START_INDEX)
  const prevLengthRef = useRef(0)
  const prependPendingRef = useRef(false)
  const didAutoSelectCommentRef = useRef(false)

  // biome-ignore lint/correctness/useExhaustiveDependencies: wip
  useEffect(() => {
    setFirstItemIndex(START_INDEX)
    prevLengthRef.current = 0
    prependPendingRef.current = false
    didAutoSelectCommentRef.current = false
    if (activeConversationId) {
      loadMoreMessages(workspaceId, MESSAGE_LIST_PER_PAGE)
    }
  }, [activeConversationId])

  // biome-ignore lint/correctness/useExhaustiveDependencies: only runs once per conversation activation
  useEffect(() => {
    if (didAutoSelectCommentRef.current) {
      return
    }
    if (messages.length === 0) {
      return
    }
    didAutoSelectCommentRef.current = true
    for (let i = messages.length - 1; i >= 0; i--) {
      const message = messages[i]
      if (
        message.messageType === "incoming" &&
        message.type === "comment" &&
        message.deletedAt == null &&
        message.sourceId
      ) {
        setReplyToMessage(message)
        break
      }
    }
  }, [messages])

  useEffect(() => {
    const prevLength = prevLengthRef.current
    const delta = messages.length - prevLength
    if (delta > 0 && prependPendingRef.current) {
      setFirstItemIndex((idx) => idx - delta)
      prependPendingRef.current = false
    }
    prevLengthRef.current = messages.length
  }, [messages.length])

  const loadMoreItems = () => {
    if (isLoadMoreMessage || !hasNextMessagePage || messages.length === 0) {
      return
    }
    prependPendingRef.current = true
    loadMoreMessages(workspaceId, MESSAGE_LIST_PER_PAGE)
  }

  return (
    <div className="flex flex-1 flex-col bg-chat-bg px-3">
      <Virtuoso
        alignToBottom={true}
        components={{
          List: MessageComponentList,
          Header: MessageComponentHeader,
        }}
        data={messages}
        firstItemIndex={firstItemIndex}
        followOutput
        initialTopMostItemIndex={{ index: "LAST" }}
        itemContent={(index, message) => {
          const previous = messages[index - firstItemIndex - 1]
          return (
            <>
              {isOtherDay(previous?.createdAt, message.createdAt) && (
                <TgDateSeparator date={message.createdAt} />
              )}
              <MessageItem
                contactName={contactName}
                key={message.id}
                message={message}
                onChangeHide={() => handleChangeHideState(message)}
                onChangeLike={() => handleChangeLikeState(message)}
                onDelete={() => {
                  handleDeleteComment({
                    id: message.id,
                    createdAt: message.createdAt,
                  })
                }}
                onEdit={handleEditMessage}
                onJumpTo={jumpTo}
                onReply={handleReplyComment}
                onReplyMessage={(quote) => setReplyToMessage(message, quote)}
              />
            </>
          )
        }}
        ref={virtuosoRef}
        startReached={loadMoreItems}
      />
    </div>
  )
}

const MessageComponentHeader: GridComponents["Header"] = () => {
  const { isLoadMoreMessage } = useChatStore((state) => state)

  return (
    <>
      <ConversationInfo />
      {isLoadMoreMessage && (
        <div className="flex items-center space-x-2 px-3 py-2">
          <Skeleton className="h-8 w-3/5 rounded-xl" />
        </div>
      )}
    </>
  )
}

const MessageComponentList: GridComponents["List"] = ({
  children,
  ...props
}) => (
  <div
    {...props}
    className="virtuoso-item-list flex flex-col gap-1 pb-2 [&>div:first-child]:mt-3"
  >
    {children}
  </div>
)
