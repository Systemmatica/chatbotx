import {
  contactAnalyticsService,
  getContactCountsResponseSchema,
  getContactsByDimensionStatsResponseSchema,
  granularityDayMonthSchema,
  macAnalyticsService,
  messageAnalyticsService,
} from "@chatbotx.io/analytics"
import z from "zod"
import { listTags } from "@/features/tags/queries"
import { possibleErrorsOnListingResource } from "@/lib/orpc/orpc-error-helper"
import { maxPerPage } from "@/lib/shared-request"
import { workspaceTokenAuthAPIForScope } from "@/orpc"
import { messagesBySenderPublicResponse } from "../schema/public"
import { publicTimeRangeQuery } from "../schemas/public-time-range"

// Fork-only analytics routes, merged in `routers/public.ts`. Paths differ from
// upstream's `/v1/analytics/*`, so both sets are served.
const workspaceTokenAuthAPI = workspaceTokenAuthAPIForScope("analytics")

const contactsSummaryAnalyticsWorkspaceTokenAPI = workspaceTokenAuthAPI
  .route({
    method: "GET",
    path: "/v1/analytics/contacts/summary",
    summary: "Get contact totals for date range",
    description:
      "Returns all, new, blocked and monthly-active contact totals for the date range.",
    tags: ["Analytics"],
  })
  .input(publicTimeRangeQuery)
  .output(
    z.object({
      data: z.object({
        total: z.number(),
        new: z.number(),
        blocked: z.number(),
        active: z.number(),
      }),
    }),
  )
  .errors(possibleErrorsOnListingResource)
  .handler(async ({ context, input }) => {
    const query = { ...input, workspaceId: context.workspace.id }
    const [total, created, blocked, active] = await Promise.all([
      contactAnalyticsService.getContactsCount(query),
      contactAnalyticsService.getNewContactsCount(query),
      contactAnalyticsService.getBlockedContactsCount(query),
      macAnalyticsService.getActiveContactsByWorkspaceForRange(query),
    ])

    return { data: { total, new: created, blocked, active } }
  })

const contactsPerDayAnalyticsWorkspaceTokenAPI = workspaceTokenAuthAPI
  .route({
    method: "GET",
    path: "/v1/analytics/contacts/per-day",
    summary: "List daily contact counts",
    description:
      "Returns one row per day with all, new or blocked contacts, chosen by `metric`.",
    tags: ["Analytics"],
  })
  .input(
    publicTimeRangeQuery.extend({
      metric: z
        .enum(["total", "new", "blocked"])
        .default("total")
        .describe("Which contacts to count."),
    }),
  )
  .output(getContactCountsResponseSchema)
  .errors(possibleErrorsOnListingResource)
  .handler(async ({ context, input }) => {
    const { metric, ...range } = input
    const query = { ...range, workspaceId: context.workspace.id }

    switch (metric) {
      case "new":
        return {
          data: await contactAnalyticsService.getNewContactsPerDay(query),
        }
      case "blocked":
        return {
          data: await contactAnalyticsService.getBlockedContactsPerDay(query),
        }
      default:
        return {
          data: await contactAnalyticsService.getContactCountsPerDay(query),
        }
    }
  })

const contactsByDimensionAnalyticsWorkspaceTokenAPI = workspaceTokenAuthAPI
  .route({
    method: "GET",
    path: "/v1/analytics/contacts/by-dimension",
    summary: "Group contacts by dimension",
    description:
      "Returns contacts of the date range grouped by country, channel or source.",
    tags: ["Analytics"],
  })
  .input(
    publicTimeRangeQuery.extend({
      dimension: z
        .enum(["country", "channel", "source"])
        .describe("Contact attribute to group by."),
    }),
  )
  .output(getContactsByDimensionStatsResponseSchema)
  .errors(possibleErrorsOnListingResource)
  .handler(async ({ context, input }) => {
    const { dimension, ...range } = input
    return {
      data: await contactAnalyticsService.getContactsByDimension({
        ...range,
        workspaceId: context.workspace.id,
        dimension,
        // This route has always counted contacts created in the range.
        metric: "new",
      }),
    }
  })

const messagesBySenderAnalyticsWorkspaceTokenAPI = workspaceTokenAuthAPI
  .route({
    method: "GET",
    path: "/v1/analytics/messages/by-sender",
    summary: "Count messages by sender",
    description:
      "Returns message counts per day or month, split by sender and channel.",
    tags: ["Analytics"],
  })
  .input(
    publicTimeRangeQuery.extend({
      granularity: granularityDayMonthSchema
        .default("day")
        .describe("Bucket size of the series."),
    }),
  )
  .output(messagesBySenderPublicResponse)
  .errors(possibleErrorsOnListingResource)
  .handler(async ({ context, input }) => ({
    data: await messageAnalyticsService.getMessagesBySender({
      ...input,
      workspaceId: context.workspace.id,
    }),
  }))

const tagDistributionAnalyticsWorkspaceTokenAPI = workspaceTokenAuthAPI
  .route({
    method: "GET",
    path: "/v1/analytics/tags",
    summary: "Count contacts per tag",
    description:
      "Returns how many contacts carry each tag right now, without a date range.",
    tags: ["Analytics"],
  })
  .output(
    z.object({
      data: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          contactsCount: z.number(),
        }),
      ),
    }),
  )
  .errors(possibleErrorsOnListingResource)
  .handler(async ({ context }) => {
    const { data } = await listTags({
      workspaceId: context.workspace.id,
      sort: [{ id: "createdAt", desc: true }],
      perPage: maxPerPage,
    })

    return {
      // `listTags` computes `contactsCount` as a query extra that the shared
      // tag resource type does not declare.
      data: data.map((tag) => ({
        id: tag.id,
        name: tag.name,
        contactsCount:
          (tag as typeof tag & { contactsCount?: number }).contactsCount ?? 0,
      })),
    }
  })

export const analyticsForkPublicRouter = {
  overviewSummary: contactsSummaryAnalyticsWorkspaceTokenAPI,
  overviewContactsPerDay: contactsPerDayAnalyticsWorkspaceTokenAPI,
  overviewContactsByDimension: contactsByDimensionAnalyticsWorkspaceTokenAPI,
  overviewMessagesBySender: messagesBySenderAnalyticsWorkspaceTokenAPI,
  overviewTags: tagDistributionAnalyticsWorkspaceTokenAPI,
}
