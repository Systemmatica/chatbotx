/** Fork-only public trigger routes, merged in `routers/public.ts`. */
import { triggerService } from "@chatbotx.io/business"
import { notFoundException } from "@chatbotx.io/business/errors"
import { z } from "zod"
import {
  possibleErrorsOnFindingResource,
  possibleErrorsOnMutatingResource,
} from "@/lib/orpc/orpc-error-helper"
import { publicIdParam } from "@/lib/public-api/params"
import { workspaceTokenAuthAPIForScope } from "@/orpc"
import {
  updateTriggerSchema,
  updateTriggerSettingsSchema,
} from "../schema/mutation"
import { triggerResource } from "../schema/resource"

const workspaceTokenAuthAPI = workspaceTokenAuthAPIForScope("automation")

const triggerPath = publicIdParam("trigger", "triggers.list")

export const triggersForkPublicRouter = {
  rename: workspaceTokenAuthAPI
    .route({
      method: "PATCH",
      path: "/v1/triggers/{id}",
      summary: "Rename or toggle trigger",
      description:
        "Changes the name or the active state of one trigger, leaving its rules as they are.",
      tags: ["Triggers"],
    })
    .input(
      z.object({
        ...triggerPath.shape,
        name: updateTriggerSettingsSchema.shape.name.describe("New name."),
        active: updateTriggerSettingsSchema.shape.active.describe(
          "Whether the trigger runs.",
        ),
      }),
    )
    .output(triggerResource)
    .errors(possibleErrorsOnMutatingResource)
    .handler(async ({ context, input }) => {
      const { id, ...patch } = input
      const updated = await triggerService.updateSettings({
        workspaceId: context.workspace.id,
        id,
        ...patch,
      })
      return { ...updated, conditions: updated.conditions ?? [] }
    }),

  replaceRules: workspaceTokenAuthAPI
    .route({
      method: "PUT",
      path: "/v1/triggers/{id}/rules",
      summary: "Replace trigger rules",
      description:
        "Replaces the conditions and actions of a trigger. Conditions without an id are created, missing ones are removed.",
      tags: ["Triggers"],
    })
    .input(updateTriggerSchema.extend(triggerPath.shape))
    .output(triggerResource)
    .errors(possibleErrorsOnMutatingResource)
    .handler(async ({ context, input }) => {
      const { id, conditions, actions } = input
      const updated = await triggerService.updateWithConditions({
        workspaceId: context.workspace.id,
        id,
        actions,
        conditions,
      })
      if (!updated) {
        throw notFoundException("Trigger not found")
      }
      return { ...updated.trigger, conditions: updated.conditions }
    }),

  dailyStats: workspaceTokenAuthAPI
    .route({
      method: "GET",
      path: "/v1/triggers/{id}/stats",
      summary: "Daily trigger executions",
      description:
        "Returns daily execution, contact, success and failure counters of one trigger.",
      tags: ["Triggers", "Analytics"],
    })
    .input(
      triggerPath.extend({
        from: z.coerce.date().optional().describe("First day, ISO 8601."),
        to: z.coerce.date().optional().describe("Last day, ISO 8601."),
      }),
    )
    .output(
      z.object({
        data: z.array(
          z.object({
            date: z.date(),
            totalExecutions: z.number(),
            totalContacts: z.number(),
            successCount: z.number(),
            failureCount: z.number(),
          }),
        ),
      }),
    )
    .errors(possibleErrorsOnFindingResource)
    .handler(async ({ context, input }) => {
      const workspaceId = context.workspace.id
      const trigger = await triggerService.findWithConditions({
        id: input.id,
        workspaceId,
      })
      if (!trigger) {
        throw notFoundException("Trigger not found")
      }
      return {
        data: await triggerService.listDailyStats({
          workspaceId,
          triggerId: trigger.id,
          from: input.from,
          to: input.to,
        }),
      }
    }),
}
