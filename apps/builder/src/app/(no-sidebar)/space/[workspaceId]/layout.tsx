import { resolveTimezone } from "@chatbotx.io/business/ads-analytics/date-range"
import { getIdFromParams } from "@chatbotx.io/utils"
import { notFound, redirect } from "next/navigation"
import type { ReactNode } from "react"
import { WorkspaceRealtimeShell } from "@/components/workspace-realtime-shell"
import { CouponTopicStoreProvider } from "@/features/coupons/provider/coupon-topic-store-context"
import { WorkspaceCommandPalette } from "@/features/workspace-search/components/command-palette"
import { WorkspaceDisplaySettingsProvider } from "@/features/workspaces/provider/workspace-display-settings-provider"
import { WorkspaceSettingsAccessProvider } from "@/features/workspaces/provider/workspace-settings-access-provider"
import { hasWorkspacePermission } from "@/lib/auth/permission-routes"
import { enforcePasswordCurrent } from "@/lib/auth/require-password-current"
import {
  getCurrentUserAndHostScopedWorkspaces,
  getCurrentUserAndTargetWorkspace,
} from "@/lib/auth/utils"
import { parseHiddenFeatures } from "@/lib/hidden-features"
import { logger } from "@/lib/log"
import { enforceWorkspaceNotScheduledForDeletionFromRequest } from "@/lib/workspace/require-not-scheduled-for-deletion"

export type WorkspaceNoSidebarLayoutProps = {
  params: Promise<{ workspaceId: string }>
  children: ReactNode
}

export default async function WorkspaceNoSidebarLayout({
  params,
  children,
}: WorkspaceNoSidebarLayoutProps) {
  const workspaceId = getIdFromParams(await params, "workspaceId")
  if (!workspaceId) {
    return notFound()
  }

  const userAndWorkspaces = await getCurrentUserAndHostScopedWorkspaces()
  if (!userAndWorkspaces) {
    logger.debug(
      `User is not authenticated or does not have access to the workspace ${workspaceId}`,
    )

    return redirect("/")
  }
  enforcePasswordCurrent(userAndWorkspaces.user)

  const result = await getCurrentUserAndTargetWorkspace(workspaceId)
  if (!result) {
    logger.debug(
      `User is not authenticated or does not have access to the workspace ${workspaceId}`,
    )

    return redirect("/")
  }

  const canManageSettings = hasWorkspacePermission(
    result.targetWorkspaceMember.permissions,
    "superAdmin",
  )
  await enforceWorkspaceNotScheduledForDeletionFromRequest(
    result.targetWorkspace,
    canManageSettings,
  )

  return (
    <CouponTopicStoreProvider autoInitialize={false} workspaceId={workspaceId}>
      {/* The flow hub's chats tab needs the realtime socket, not calling. */}
      <WorkspaceRealtimeShell
        callHistoryEnabled={false}
        callingEnabled={false}
        realtimeEnabled
      >
        <WorkspaceDisplaySettingsProvider
          timeDisplayFormat={result.targetWorkspace.timeDisplayFormat}
          timezone={resolveTimezone(result.targetWorkspace.timezone)}
        >
          <WorkspaceSettingsAccessProvider
            canManageSettings={canManageSettings}
          >
            {children}
          </WorkspaceSettingsAccessProvider>
        </WorkspaceDisplaySettingsProvider>
      </WorkspaceRealtimeShell>
      <WorkspaceCommandPalette
        hiddenFeatures={parseHiddenFeatures()}
        permissions={result.targetWorkspaceMember.permissions}
        workspaceId={workspaceId}
      />
    </CouponTopicStoreProvider>
  )
}
