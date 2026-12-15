import { outreachService } from "@chatbotx.io/business"
import z from "zod"
import { requireContactPermissionScope } from "@/features/contacts/permissions"
import { withWorkspaceIdSchema } from "@/features/workspaces/schema/resource"
import { workspaceAuthorizedMidddleware } from "@/middlewares/auth"
import { authorizedAPI } from "@/orpc"
import {
  outreachCardTagsRequest,
  outreachCardTagsResponse,
  outreachContactRequest,
  outreachSendRequest,
  outreachStageRequest,
  outreachStateResponse,
  outreachSummaryResponse,
  outreachTextRequest,
} from "../schemas"

const tags = ["Outreach"]
const ok = z.object({ ok: z.literal(true) })
const base = "/workspaces/{workspaceId}/contacts/{contactId}/outreach"

export const outreachAPI = {
  getOutreachAPI: authorizedAPI
    .route({
      method: "GET",
      path: base,
      summary: "Outreach state of a contact",
      tags,
    })
    .input(outreachContactRequest)
    .use(workspaceAuthorizedMidddleware, (input) => input.workspaceId)
    .output(outreachStateResponse)
    .handler(async ({ input }) => {
      await requireContactPermissionScope(input.workspaceId)
      return { data: await outreachService.get(input) }
    }),

  sendOutreachAPI: authorizedAPI
    .route({
      method: "POST",
      path: `${base}/send`,
      summary: "Queue a reply for sending",
      tags,
    })
    .input(outreachSendRequest)
    .use(workspaceAuthorizedMidddleware, (input) => input.workspaceId)
    .output(z.object({ ok: z.literal(true), sendAt: z.date().nullable() }))
    .handler(async ({ input }) => {
      await requireContactPermissionScope(input.workspaceId)
      const { sendAt } = await outreachService.requestSend(input)
      return { ok: true as const, sendAt }
    }),

  outreachCardTagsAPI: authorizedAPI
    .route({
      method: "POST",
      path: "/workspaces/{workspaceId}/outreach/card-tags",
      summary: "Kanban card tags of outreach contacts",
      tags,
    })
    .input(outreachCardTagsRequest)
    .use(workspaceAuthorizedMidddleware, (input) => input.workspaceId)
    .output(outreachCardTagsResponse)
    .handler(async ({ input }) => {
      await requireContactPermissionScope(input.workspaceId)
      const tagsByContact = await outreachService.cardTags(input)
      return { data: Object.fromEntries(tagsByContact) }
    }),

  outreachSummaryAPI: authorizedAPI
    .route({
      method: "GET",
      path: "/workspaces/{workspaceId}/outreach/summary",
      summary: "Outreach funnel by week, statuses and the send journal",
      tags,
    })
    .input(withWorkspaceIdSchema)
    .use(workspaceAuthorizedMidddleware, (input) => input.workspaceId)
    .output(outreachSummaryResponse)
    .handler(async ({ input }) => {
      await requireContactPermissionScope(input.workspaceId)
      return { data: await outreachService.summary(input) }
    }),

  cancelOutreachSendAPI: authorizedAPI
    .route({
      method: "POST",
      path: `${base}/cancel`,
      summary: "Cancel a queued reply",
      tags,
    })
    .input(outreachContactRequest)
    .use(workspaceAuthorizedMidddleware, (input) => input.workspaceId)
    .output(ok)
    .handler(async ({ input }) => {
      await requireContactPermissionScope(input.workspaceId)
      await outreachService.cancelSend(input)
      return { ok: true as const }
    }),

  dismissOutreachDraftAPI: authorizedAPI
    .route({
      method: "POST",
      path: `${base}/dismiss`,
      summary: "Drop the proposed reply",
      tags,
    })
    .input(outreachContactRequest)
    .use(workspaceAuthorizedMidddleware, (input) => input.workspaceId)
    .output(ok)
    .handler(async ({ input }) => {
      await requireContactPermissionScope(input.workspaceId)
      await outreachService.dismissDraft(input)
      return { ok: true as const }
    }),

  commentOutreachAPI: authorizedAPI
    .route({
      method: "POST",
      path: `${base}/comment`,
      summary: "Leave an instruction for the assistant",
      tags,
    })
    .input(outreachTextRequest)
    .use(workspaceAuthorizedMidddleware, (input) => input.workspaceId)
    .output(ok)
    .handler(async ({ input }) => {
      await requireContactPermissionScope(input.workspaceId)
      await outreachService.addComment(input)
      return { ok: true as const }
    }),

  setOutreachStageAPI: authorizedAPI
    .route({
      method: "PATCH",
      path: base,
      summary: "Change status, turn or next step",
      tags,
    })
    .input(outreachStageRequest)
    .use(workspaceAuthorizedMidddleware, (input) => input.workspaceId)
    .output(ok)
    .handler(async ({ input }) => {
      await requireContactPermissionScope(input.workspaceId)
      await outreachService.setStage(input)
      return { ok: true as const }
    }),
}
