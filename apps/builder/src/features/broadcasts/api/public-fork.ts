/** Fork-only public broadcast routes, merged in `routers/public.ts`. */
import {
  broadcastAnalyticsService,
  getBroadcastStatsResponse,
} from "@chatbotx.io/analytics"
import { broadcastService } from "@chatbotx.io/business"
import { ChatbotXException } from "@chatbotx.io/business/errors"
import { z } from "zod"
import {
  possibleErrorsOnFindingResource,
  possibleErrorsOnMutatingResource,
} from "@/lib/orpc/orpc-error-helper"
import { workspaceTokenAuthAPIForScope } from "@/orpc"
import { updateBroadcastSchema } from "../schema/action"
import { publicBroadcastResource } from "../schema/resource"

const workspaceTokenAuthAPI = workspaceTokenAuthAPIForScope("broadcasts")

const broadcastPath = z.object({
  idOrName: z
    .string()
    .describe("Broadcast id or exact name. Get it from `broadcasts.list`."),
})

const notScheduledException = () =>
  new ChatbotXException(
    "Only a broadcast that has not started sending can be changed",
    "broadcastNotScheduled",
    409,
  )

const findBroadcast = (workspaceId: string, idOrName: string) =>
  broadcastService.findByIdOrName({ workspaceId, idOrName })

export const broadcastsForkPublicRouter = {
  renameByKey: workspaceTokenAuthAPI
    .route({
      method: "PATCH",
      path: "/v1/broadcasts/{idOrName}",
      summary: "Rename broadcast",
      description:
        "Changes the name of one broadcast; nothing else about it is touched.",
      tags: ["Broadcasts"],
    })
    .input(updateBroadcastSchema.and(broadcastPath))
    .output(publicBroadcastResource)
    .errors(possibleErrorsOnMutatingResource)
    .handler(async ({ context, input }) => {
      const { idOrName, ...data } = input
      const workspaceId = context.workspace.id
      const broadcast = await findBroadcast(workspaceId, idOrName)
      await broadcastService.update({ workspaceId, id: broadcast.id }, data)
      return await findBroadcast(workspaceId, broadcast.id)
    }),

  reschedule: workspaceTokenAuthAPI
    .route({
      method: "PUT",
      path: "/v1/broadcasts/{idOrName}/schedule",
      summary: "Reschedule broadcast",
      description:
        "Moves the send time of a broadcast that has not started sending.",
      tags: ["Broadcasts"],
    })
    .input(
      broadcastPath.extend({
        schedulesAt: z.coerce
          .date()
          .refine((date) => date > new Date(), {
            message: "Schedules must be after now.",
          })
          .describe("New send time, ISO 8601, in the future."),
      }),
    )
    .output(publicBroadcastResource)
    .errors(possibleErrorsOnMutatingResource)
    .handler(async ({ context, input }) => {
      const workspaceId = context.workspace.id
      const broadcast = await findBroadcast(workspaceId, input.idOrName)
      const updated = await broadcastService.reschedule({
        workspaceId,
        id: broadcast.id,
        schedulesAt: input.schedulesAt,
      })
      if (!updated) {
        throw notScheduledException()
      }
      return await findBroadcast(workspaceId, broadcast.id)
    }),

  cancel: workspaceTokenAuthAPI
    .route({
      method: "POST",
      path: "/v1/broadcasts/{idOrName}/cancel",
      summary: "Cancel scheduled broadcast",
      description:
        "Cancels a scheduled broadcast as long as sending has not started.",
      tags: ["Broadcasts"],
    })
    .input(broadcastPath)
    .output(publicBroadcastResource)
    .errors(possibleErrorsOnMutatingResource)
    .handler(async ({ context, input }) => {
      const workspaceId = context.workspace.id
      const broadcast = await findBroadcast(workspaceId, input.idOrName)
      const cancelled = await broadcastService.cancelScheduled({
        workspaceId,
        id: broadcast.id,
      })
      if (!cancelled) {
        throw notScheduledException()
      }
      return await findBroadcast(workspaceId, broadcast.id)
    }),

  deliveryStats: workspaceTokenAuthAPI
    .route({
      method: "GET",
      path: "/v1/broadcasts/{idOrName}/stats",
      summary: "Get broadcast delivery stats",
      description:
        "Returns sent, delivered, seen, clicked and failed counters.",
      tags: ["Broadcasts", "Analytics"],
    })
    .input(broadcastPath)
    .output(getBroadcastStatsResponse)
    .errors(possibleErrorsOnFindingResource)
    .handler(async ({ context, input }) => {
      const broadcast = await findBroadcast(
        context.workspace.id,
        input.idOrName,
      )
      return await broadcastAnalyticsService.getStats({
        workspaceId: context.workspace.id,
        broadcastId: broadcast.id,
      })
    }),
}
