import { getIdFromParams } from "@chatbotx.io/utils"
import { notFound } from "next/navigation"
import { requireContactPermissionScope } from "@/features/contacts/permissions"
import { KanbanView } from "@/features/kanban/components/kanban-view"
import { requireContactsAccess } from "@/lib/auth/require-workspace-permission"

export default async function KanbanPage(props: {
  params: Promise<{ workspaceId: string }>
}) {
  const workspaceId = getIdFromParams(await props.params, "workspaceId")
  if (!workspaceId) {
    return notFound()
  }
  await requireContactsAccess(workspaceId)
  const contactPermissionScope =
    await requireContactPermissionScope(workspaceId)

  return (
    <KanbanView
      canManageBoards={!contactPermissionScope.restrictToAssignedUserId}
      canViewEmailAndPhone={contactPermissionScope.canViewEmailAndPhone}
      workspaceId={workspaceId}
    />
  )
}
