"use client"

import type { Edge, Node } from "@xyflow/react"
import { useTranslations } from "next-intl"
import { AppBreadcrumb } from "@/components/app-breadcrumb"
import { FlowHubTabs } from "../components/flow-hub-tabs"
import { PinFlowButton } from "../components/pin-flow-button"
import type { FlowResource } from "../schema/resource"
import { FlowEditToolbar } from "./flow-edit-toolbar"

export function FrameHeader({
  flow,
  canRevertToPublished,
  hasPublishedVersion,
  cancelAutosave,
  markSaved,
  isTemplateLocked,
}: {
  flow: FlowResource
  canRevertToPublished: boolean
  hasPublishedVersion: boolean
  cancelAutosave: (() => void) | null
  markSaved: ((nodes: Node[], edges: Edge[]) => void) | null
  isTemplateLocked: boolean
}) {
  const t = useTranslations()

  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b px-4">
      <div className="flex min-w-0 flex-1 items-center gap-1">
        <AppBreadcrumb
          items={[
            {
              label: t("fields.flows.label"),
              href: `/space/${flow.workspaceId}/flows`,
            },
            { label: flow.name, href: "" },
          ]}
        />
        <PinFlowButton
          flowId={flow.id}
          flowName={flow.name}
          workspaceId={flow.workspaceId}
        />
      </div>
      <FlowHubTabs flowId={flow.id} workspaceId={flow.workspaceId} />
      {/* <ThemeSwitcher /> */}

      {isTemplateLocked ? null : (
        <FlowEditToolbar
          cancelAutosave={cancelAutosave}
          canRevertToPublished={canRevertToPublished}
          flow={flow}
          hasPublishedVersion={hasPublishedVersion}
          markSaved={markSaved}
          workspaceId={flow.workspaceId}
        />
      )}
    </header>
  )
}
