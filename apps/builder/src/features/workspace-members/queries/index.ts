import { workspaceMemberService } from "@chatbotx.io/business"
import type {
  GetWorkspaceMemberRequest,
  GetWorkspaceMemberResponse,
  ListWorkspaceMembersRequest,
  ListWorkspaceMembersResponse,
} from "../schema/query"
import type { WorkspaceMemberResource } from "../schema/resource"

/** A member's private Telegram chat id never reaches the browser. */
const withoutTelegramChatId = <T extends object>(
  member: T,
): Omit<T, "telegramChatId"> => {
  const { telegramChatId: _, ...rest } = member as T & {
    telegramChatId?: string | null
  }
  return rest as Omit<T, "telegramChatId">
}

export async function listWorkspaceMembers(
  input: ListWorkspaceMembersRequest,
): Promise<ListWorkspaceMembersResponse> {
  const { data, pageCount } = await workspaceMemberService.listPaginated(input)
  return { data: data.map(withoutTelegramChatId), pageCount }
}

export async function getWorkspaceMember(
  input: GetWorkspaceMemberRequest,
): Promise<GetWorkspaceMemberResponse | undefined> {
  const member = await workspaceMemberService.findByIdWithUser({
    id: input.memberId,
    workspaceId: input.workspaceId,
  })
  return member && withoutTelegramChatId(member)
}

export const getAllWorkspaceMembers = async (userId: string) => {
  const workspaceMembers = await workspaceMemberService.listByUserIdUncached({
    userId,
  })

  const workspaces = workspaceMembers.map((member) => member.workspace)

  const workspaceIds = Array.from(
    new Set(workspaces.map((workspace) => workspace.id)),
  )

  return {
    workspaceMembers: workspaceMembers as WorkspaceMemberResource[],
    workspaces,
    workspaceIds,
  }
}
