/** Fork-only public ref link analytics routes, merged in `routers/public.ts`. */
import {
  listFlowNodeContactsResponse,
  refLinkAnalyticsService,
  refLinkTimeseriesRow,
} from "@chatbotx.io/analytics"
import { reflinkService } from "@chatbotx.io/business"
import { z } from "zod"
import { publicTimeRangeQuery } from "@/features/analytics/schemas/public-time-range"
import { possibleErrorsOnFindingResource } from "@/lib/orpc/orpc-error-helper"
import { publicIdParam } from "@/lib/public-api/params"
import { workspaceTokenAuthAPIForScope } from "@/orpc"

const workspaceTokenAuthAPI = workspaceTokenAuthAPIForScope("automation")

export const reflinksForkPublicRouter = {
  dailyStats: workspaceTokenAuthAPI
    .route({
      method: "GET",
      path: "/v1/ref-links/{id}/stats",
      summary: "Daily ref link opens",
      description: "Returns daily opens of one ref link for a date range.",
      tags: ["Ref Links", "Analytics"],
    })
    .input(
      publicTimeRangeQuery.extend(
        publicIdParam("ref link", "reflinks.list").shape,
      ),
    )
    .output(z.object({ data: z.array(refLinkTimeseriesRow) }))
    .errors(possibleErrorsOnFindingResource)
    .handler(async ({ context, input }) => {
      const reflink = await reflinkService.findOrFail({
        workspaceId: context.workspace.id,
        id: input.id,
      })
      const data = await refLinkAnalyticsService.getRefLinkStatsByDateRange({
        workspaceId: context.workspace.id,
        linkId: reflink.id,
        startDate: input.from.toISOString(),
        endDate: input.to.toISOString(),
        timezone: input.timezone,
      })
      return { data }
    }),

  openedContacts: workspaceTokenAuthAPI
    .route({
      method: "GET",
      path: "/v1/ref-links/{id}/contacts",
      summary: "List contacts that opened ref link",
      description: "Returns a page of contacts that opened one ref link.",
      tags: ["Ref Links", "Analytics"],
    })
    .input(
      publicIdParam("ref link", "reflinks.list").extend({
        page: z.coerce
          .number()
          .int()
          .min(1)
          .default(1)
          .describe("Page number, starting at 1."),
        perPage: z.coerce
          .number()
          .int()
          .min(1)
          .max(100)
          .default(20)
          .describe("Page size, up to 100."),
      }),
    )
    .output(listFlowNodeContactsResponse)
    .errors(possibleErrorsOnFindingResource)
    .handler(async ({ context, input }) => {
      const reflink = await reflinkService.findOrFail({
        workspaceId: context.workspace.id,
        id: input.id,
      })
      return await refLinkAnalyticsService.getRefLinkContactStats({
        workspaceId: context.workspace.id,
        linkId: reflink.id,
        page: input.page,
        perPage: input.perPage,
      })
    }),
}
