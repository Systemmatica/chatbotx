/**
 * Fork-only public flow routes. Kept apart from `./public.ts` so upstream
 * upgrades do not conflict with them; `routers/public.ts` merges both.
 * External scripts call these paths, so keep method, path and response shape.
 */
import {
  flowAnalyticsService,
  flowNodeStatsResponse,
} from "@chatbotx.io/analytics"
import { flowService, folderService } from "@chatbotx.io/business"
import { notFoundException } from "@chatbotx.io/business/errors"
import { folderTypes } from "@chatbotx.io/database/partials"
import { zodBigintAsString } from "@chatbotx.io/utils"
import {
  possibleErrorsOnFindingResource,
  possibleErrorsOnMutatingResource,
} from "@/lib/orpc/orpc-error-helper"
import { publicIdParam } from "@/lib/public-api/params"
import { workspaceTokenAuthAPIForScope } from "@/orpc"
import { flowResource } from "../schema/resource"

const workspaceTokenAuthAPI = workspaceTokenAuthAPIForScope("automation")

const findFlowOrFail = async (workspaceId: string, id: string) => {
  const flow = await flowService.findBy({ workspaceId, id })
  if (!flow) {
    throw notFoundException("Flow not found")
  }
  return flow
}

export const flowsForkPublicRouter = {
  moveToFolder: workspaceTokenAuthAPI
    .route({
      method: "PUT",
      path: "/v1/flows/{id}/folder",
      summary: "Move flow to folder",
      description:
        "Moves a flow to a flow folder. Pass `folderId: null` to move it to the root.",
      tags: ["Flows"],
    })
    .input(
      publicIdParam("flow", "flows.list").extend({
        folderId: zodBigintAsString()
          .nullable()
          .describe("Target flow folder id, or null for no folder."),
      }),
    )
    .output(flowResource)
    .errors(possibleErrorsOnMutatingResource)
    .handler(async ({ context, input }) => {
      const workspaceId = context.workspace.id
      await findFlowOrFail(workspaceId, input.id)
      await folderService.changeFolder({
        workspaceId,
        folderType: folderTypes.enum.flow,
        modelIds: [input.id],
        newFolderId: input.folderId ?? "",
      })
      return await findFlowOrFail(workspaceId, input.id)
    }),

  nodeStats: workspaceTokenAuthAPI
    .route({
      method: "GET",
      path: "/v1/flows/{id}/stats",
      summary: "Get per-node flow analytics",
      description:
        "Returns sent, delivered, clicked and failed counters for every node of one flow.",
      tags: ["Flows", "Analytics"],
    })
    .input(publicIdParam("flow", "flows.list"))
    .output(flowNodeStatsResponse)
    .errors(possibleErrorsOnFindingResource)
    .handler(async ({ context, input }) => {
      const flow = await findFlowOrFail(context.workspace.id, input.id)
      return await flowAnalyticsService.getFlowStats({
        workspaceId: context.workspace.id,
        flowId: flow.id,
      })
    }),
}
