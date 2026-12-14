import { getIdFromParams } from "@chatbotx.io/utils"
import { notFound } from "next/navigation"
import { ProcessView } from "@/features/processes/components/process-view"
import { requireWorkspacePermission } from "@/lib/auth/require-workspace-permission"

export default async function ProcessPage(props: {
  params: Promise<{ workspaceId: string; processId: string }>
}) {
  const params = await props.params
  const workspaceId = getIdFromParams(params, "workspaceId")
  const processId = getIdFromParams(params, "processId")
  if (!(workspaceId && processId)) {
    return notFound()
  }
  await requireWorkspacePermission(workspaceId, "flows")

  return <ProcessView processId={processId} workspaceId={workspaceId} />
}
