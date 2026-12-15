import { getIdFromParams } from "@chatbotx.io/utils"
import { notFound } from "next/navigation"
import { OutreachSummaryView } from "@/features/outreach/components/outreach-summary-view"
import { requireContactsAccess } from "@/lib/auth/require-workspace-permission"

export default async function OutreachSummaryPage(props: {
  params: Promise<{ workspaceId: string }>
}) {
  const workspaceId = getIdFromParams(await props.params, "workspaceId")
  if (!workspaceId) {
    return notFound()
  }
  await requireContactsAccess(workspaceId)
  return <OutreachSummaryView workspaceId={workspaceId} />
}
