import { processService } from "@chatbotx.io/business"
import { ChatbotXException } from "@chatbotx.io/business/errors"
import { ORPCError } from "@orpc/server"
import z from "zod"
import { withWorkspaceIdSchema } from "@/features/workspaces/schema/resource"
import { hasWorkspacePermission } from "@/lib/auth/permission-routes"
import { getCurrentUserAndTargetWorkspace } from "@/lib/auth/utils"
import { workspaceAuthorizedMidddleware } from "@/middlewares/auth"
import { authorizedAPI } from "@/orpc"
import {
  createProcessRequest,
  processCandidateResource,
  processCandidatesRequest,
  processDetailResource,
  processIdRequest,
  processItemRequest,
  processSummaryResource,
  updateProcessRequest,
} from "../schemas"

const tags = ["Processes"]

/** Processes group flows and the rest, so they need the `flows` permission. */
const requireFlowsMember = async (workspaceId: string) => {
  const member = await getCurrentUserAndTargetWorkspace(workspaceId)
  if (!member) {
    throw new ORPCError("UNAUTHORIZED")
  }
  if (
    !hasWorkspacePermission(member.targetWorkspaceMember.permissions, "flows")
  ) {
    throw new ChatbotXException(
      "User is not authorized to manage processes",
      "forbidden",
      403,
    )
  }
}

export const processesAPI = {
  listProcessesAPI: authorizedAPI
    .route({
      method: "GET",
      path: "/workspaces/{workspaceId}/processes",
      summary: "List business processes with object counts per step",
      tags,
    })
    .input(withWorkspaceIdSchema)
    .use(workspaceAuthorizedMidddleware, (input) => input.workspaceId)
    .output(z.object({ data: z.array(processSummaryResource) }))
    .handler(async ({ input }) => {
      await requireFlowsMember(input.workspaceId)
      return { data: await processService.list(input.workspaceId) }
    }),

  getProcessAPI: authorizedAPI
    .route({
      method: "GET",
      path: "/workspaces/{workspaceId}/processes/{processId}",
      summary: "Get a business process with its objects by step",
      tags,
    })
    .input(processIdRequest)
    .use(workspaceAuthorizedMidddleware, (input) => input.workspaceId)
    .output(processDetailResource)
    .handler(async ({ input }) => {
      await requireFlowsMember(input.workspaceId)
      return await processService.get(input.workspaceId, input.processId)
    }),

  createProcessAPI: authorizedAPI
    .route({
      method: "POST",
      path: "/workspaces/{workspaceId}/processes",
      summary: "Create a business process",
      tags,
    })
    .input(createProcessRequest)
    .use(workspaceAuthorizedMidddleware, (input) => input.workspaceId)
    .output(z.object({ id: z.string() }))
    .handler(async ({ input }) => {
      await requireFlowsMember(input.workspaceId)
      const created = await processService.create(input)
      return { id: created.id }
    }),

  updateProcessAPI: authorizedAPI
    .route({
      method: "PATCH",
      path: "/workspaces/{workspaceId}/processes/{processId}",
      summary: "Rename or recolor a business process",
      tags,
    })
    .input(updateProcessRequest)
    .use(workspaceAuthorizedMidddleware, (input) => input.workspaceId)
    .handler(async ({ input }) => {
      await requireFlowsMember(input.workspaceId)
      await processService.update(input)
    }),

  deleteProcessAPI: authorizedAPI
    .route({
      method: "DELETE",
      path: "/workspaces/{workspaceId}/processes/{processId}",
      summary: "Delete a business process (its objects stay)",
      tags,
    })
    .input(processIdRequest)
    .use(workspaceAuthorizedMidddleware, (input) => input.workspaceId)
    .handler(async ({ input }) => {
      await requireFlowsMember(input.workspaceId)
      await processService.remove(input.workspaceId, input.processId)
    }),

  attachProcessItemAPI: authorizedAPI
    .route({
      method: "PUT",
      path: "/workspaces/{workspaceId}/processes/{processId}/items/{kind}/{entityId}",
      summary: "Put an object into a business process",
      tags,
    })
    .input(processItemRequest)
    .use(workspaceAuthorizedMidddleware, (input) => input.workspaceId)
    .handler(async ({ input }) => {
      await requireFlowsMember(input.workspaceId)
      await processService.attach(input)
    }),

  detachProcessItemAPI: authorizedAPI
    .route({
      method: "DELETE",
      path: "/workspaces/{workspaceId}/processes/{processId}/items/{kind}/{entityId}",
      summary: "Take an object out of a business process",
      tags,
    })
    .input(processItemRequest)
    .use(workspaceAuthorizedMidddleware, (input) => input.workspaceId)
    .handler(async ({ input }) => {
      await requireFlowsMember(input.workspaceId)
      await processService.detach(input)
    }),

  listProcessCandidatesAPI: authorizedAPI
    .route({
      method: "GET",
      path: "/workspaces/{workspaceId}/process-candidates/{kind}",
      summary: "List objects of one kind that can be put into a process",
      tags,
    })
    .input(processCandidatesRequest)
    .use(workspaceAuthorizedMidddleware, (input) => input.workspaceId)
    .output(z.object({ data: z.array(processCandidateResource) }))
    .handler(async ({ input }) => {
      await requireFlowsMember(input.workspaceId)
      return { data: await processService.candidates(input) }
    }),
}
