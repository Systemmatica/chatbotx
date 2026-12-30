import { cookies } from "next/headers"
import { notFound } from "next/navigation"
import { buildContactPermissionScope } from "@/features/contacts/permissions"
import {
  buildConversationFilters,
  loadConversationFilterParams,
  normalizeInboxUrlFilters,
} from "@/features/conversations/lib/conversation-filter-url"
import { workspaceHasStore } from "@/features/orders/lib/workspace-has-store"
import {
  hasWorkspacePermission,
  PERMISSION_NAV,
} from "@/lib/auth/permission-routes"
import { getCurrentUserAndTargetWorkspace } from "@/lib/auth/utils"
import { logger } from "@/lib/log"
import { conversationAccessCheckForCaller } from "@/lib/public-api/member-scope"
import { ChatLayout } from "./chat-layout"
import { getInboxInitialState } from "./queries/get-inbox-initial-state.query"
import type { ConversationFilters } from "./store/chat-store"
import { ChatStoreProvider } from "./store/chat-store-provider"

const DEFAULT_LAYOUT: [number, number, number] = [25, 50, 25]

const readSavedLayout = async (): Promise<[number, number, number]> => {
  const saved = (await cookies()).get("csm:layout:inbox")
  if (!saved) {
    return DEFAULT_LAYOUT
  }
  try {
    return JSON.parse(saved.value)
  } catch {
    return DEFAULT_LAYOUT
  }
}

/**
 * The inbox (conversation list, chat, contact panel) with its seeded store.
 * Shared by the workspace inbox and the flow hub's "Chats" tab, which presets
 * `contactFilter`. Callers check contacts access first.
 */
export async function InboxScreen({
  workspaceId,
  query = {},
  contactFilter,
}: {
  workspaceId: string
  /** The page's search params (shared-link filters and open conversation). */
  query?: Record<string, string | string[] | undefined>
  contactFilter?: ConversationFilters["contactFilter"]
}) {
  const userAndWorkspace = await getCurrentUserAndTargetWorkspace(workspaceId)
  if (!userAndWorkspace) {
    return notFound()
  }
  const { user, targetWorkspaceMember } = userAndWorkspace
  const contactPermissionScope = buildContactPermissionScope({
    permissions: targetWorkspaceMember.permissions,
    userId: user.id,
  })
  if (!contactPermissionScope) {
    return notFound()
  }
  const { canViewEmailAndPhone } = contactPermissionScope
  const conversationId =
    typeof query.conversationId === "string" ? query.conversationId : undefined

  // Hides seeded translations of conversations outside the member's scope. If
  // the scope cannot be resolved, the seed carries no translation at all
  // rather than failing the Inbox.
  const [savedLayout, canSeeConversation, hasStore] = await Promise.all([
    readSavedLayout(),
    conversationAccessCheckForCaller({
      workspace: { id: workspaceId },
      member: targetWorkspaceMember,
      user,
    }).catch((err: unknown) => {
      logger.warn(
        { err, workspaceId },
        "Inbox: failed to resolve the member's conversation scope",
      )
      return async () => false
    }),
    workspaceHasStore(workspaceId),
  ])
  // The filters of a shared link: normalised like the client does, so the
  // seeded first page is the one the list would load.
  const filters = buildConversationFilters(
    contactFilter ? { contactFilter } : {},
    normalizeInboxUrlFilters(loadConversationFilterParams(query), {
      canFilterByContactInfo: canViewEmailAndPhone,
      hasStore,
    }),
  )
  const initialState = await getInboxInitialState({
    workspaceId,
    conversationId,
    contactPermissionScope,
    canSeeConversation,
    filters,
  })

  return (
    <ChatStoreProvider initialState={initialState}>
      <ChatLayout
        canOpenBroadcasts={hasWorkspacePermission(
          targetWorkspaceMember.permissions,
          PERMISSION_NAV.broadcasts,
        )}
        canViewEmailAndPhone={canViewEmailAndPhone}
        hasStore={hasStore}
        layout={savedLayout}
        workspaceId={workspaceId}
      />
    </ChatStoreProvider>
  )
}
