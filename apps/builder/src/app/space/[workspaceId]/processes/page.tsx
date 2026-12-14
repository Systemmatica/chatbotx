import { getIdFromParams } from "@chatbotx.io/utils"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ProcessesView } from "@/features/processes/components/processes-view"
import { requireWorkspacePermission } from "@/lib/auth/require-workspace-permission"

export default async function ProcessesPage(props: {
  params: Promise<{ workspaceId: string }>
}) {
  const workspaceId = getIdFromParams(await props.params, "workspaceId")
  if (!workspaceId) {
    return notFound()
  }
  await requireWorkspacePermission(workspaceId, "flows")

  return (
    <Suspense>
      <ProcessesView workspaceId={workspaceId} />
    </Suspense>
  )
}
