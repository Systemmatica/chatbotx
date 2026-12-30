"use client"

import { Button } from "@chatbotx.io/ui/components/ui/button"
import { Loader2Icon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { AppBreadcrumb } from "@/components/app-breadcrumb"
import { client } from "@/lib/orpc/orpc"
import { FlowHubTabs } from "../components/flow-hub-tabs"
import { PinFlowButton } from "../components/pin-flow-button"
import type { FlowResource } from "../schema/resource"

export function FlowAnalyticsHeader({ flow }: { flow: FlowResource }) {
  const t = useTranslations()
  const router = useRouter()
  const [isDeleting, setIsDeleting] = useState(false)

  const handleDelete = async () => {
    setIsDeleting(true)
    try {
      await client.flowsAPI.privateResetFlowStatsAPI({
        workspaceId: flow.workspaceId,
        flowId: flow.id,
      })
      router.push(`/space/${flow.workspaceId}/flows/${flow.id}`)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b px-4">
      <div className="flex min-w-0 flex-1 items-center gap-1">
        <AppBreadcrumb
          items={[
            {
              label: t("fields.flows.label"),
              href: `/space/${flow.workspaceId}/flows`,
            },
            {
              label: flow.name,
              href: `/space/${flow.workspaceId}/flows/${flow.id}`,
            },
            { label: t("actions.analytics"), href: "" },
          ]}
        />
        <PinFlowButton
          flowId={flow.id}
          flowName={flow.name}
          workspaceId={flow.workspaceId}
        />
      </div>

      <FlowHubTabs flowId={flow.id} workspaceId={flow.workspaceId} />

      <Button
        disabled={isDeleting}
        onClick={handleDelete}
        size="sm"
        variant="destructive"
      >
        {isDeleting && <Loader2Icon className="animate-spin" />}
        {t("actions.deleteAnalytics")}
      </Button>
    </header>
  )
}
