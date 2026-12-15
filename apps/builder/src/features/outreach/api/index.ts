import { outreachService } from "@chatbotx.io/business"
import z from "zod"
import { requireContactPermissionScope } from "@/features/contacts/permissions"
import { workspaceAuthorizedMidddleware } from "@/middlewares/auth"
import { authorizedAPI } from "@/orpc"
import {
  outreachContactRequest,
  outreachStageRequest,
  outreachStateResponse,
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
    .input(outreachTextRequest)
    .use(workspaceAuthorizedMidddleware, (input) => input.workspaceId)
    .output(ok)
    .handler(async ({ input }) => {
      await requireContactPermissionScope(input.workspaceId)
      await outreachService.requestSend(input)
      return { ok: true as const }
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
