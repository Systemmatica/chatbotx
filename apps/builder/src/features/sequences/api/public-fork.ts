/** Fork-only public sequence step routes, merged in `routers/public.ts`. */
import { contactSequenceService } from "@chatbotx.io/business/contact-sequence"
import { notFoundException } from "@chatbotx.io/business/errors"
import { sequenceService } from "@chatbotx.io/business/sequence"
import { zodBigintAsString } from "@chatbotx.io/utils"
import { z } from "zod"
import {
  possibleErrorsOnDeletingResource,
  possibleErrorsOnMutatingResource,
} from "@/lib/orpc/orpc-error-helper"
import { publicContactIdentifier } from "@/lib/public-api/contact-identifier"
import { contactIdFor } from "@/lib/public-api/member-scope"
import { workspaceTokenAuthAPIForScope } from "@/orpc"
import { publicSequenceStepFieldsRequest } from "../schema/action"

const workspaceTokenAuthAPI = workspaceTokenAuthAPIForScope("broadcasts")
const contactsTokenAuthAPI = workspaceTokenAuthAPIForScope("contacts")

const sequencePath = z.object({
  id: zodBigintAsString().describe(
    "Sequence id. Get it from `sequences.list`.",
  ),
})

const upsertStep = async (
  workspaceId: string,
  sequenceId: string,
  stepId: string | undefined,
  data: Parameters<typeof sequenceService.upsertStep>[0]["data"],
) => {
  await sequenceService.assertOwned({ workspaceId, sequenceId })
  return await sequenceService.upsertStep({
    workspaceId,
    sequenceId,
    stepId,
    data,
  })
}

export const sequencesForkPublicRouter = {
  addStep: workspaceTokenAuthAPI
    .route({
      method: "POST",
      path: "/v1/sequences/{id}/steps",
      summary: "Add sequence step",
      description:
        "Appends a new step to the end of a sequence and returns its id.",
      successStatus: 201,
      tags: ["Sequences"],
    })
    .input(publicSequenceStepFieldsRequest.and(sequencePath))
    .output(z.object({ stepId: z.string() }))
    .errors(possibleErrorsOnMutatingResource)
    .handler(async ({ context, input }) => {
      const { id, ...data } = input
      return await upsertStep(context.workspace.id, id, undefined, data)
    }),

  updateStep: workspaceTokenAuthAPI
    .route({
      method: "PUT",
      path: "/v1/sequences/{id}/steps/{stepId}",
      summary: "Update sequence step",
      description:
        "Updates one step. `order` is required; omitted optional fields keep their value.",
      tags: ["Sequences"],
    })
    .input(
      publicSequenceStepFieldsRequest.and(
        sequencePath.extend({
          stepId: zodBigintAsString().describe(
            "Step id. Get it from `sequences.get`.",
          ),
        }),
      ),
    )
    .output(z.object({ stepId: z.string() }))
    .errors(possibleErrorsOnMutatingResource)
    .handler(async ({ context, input }) => {
      const { id, stepId, ...data } = input
      return await upsertStep(context.workspace.id, id, stepId, data)
    }),
}

export const contactSequencesForkPublicRouter = {
  removeFromSequence: contactsTokenAuthAPI
    .route({
      method: "DELETE",
      path: "/v1/contacts/{identifier}/sequences/{sequenceId}",
      summary: "Unsubscribe contact from one sequence",
      description:
        "Unsubscribes a contact from one sequence. Returns 404 when the contact is not subscribed to it.",
      successStatus: 204,
      tags: ["Contacts", "Sequences"],
    })
    .input(
      z.object({
        identifier: publicContactIdentifier,
        sequenceId: zodBigintAsString().describe(
          "Sequence id. Get it from `sequences.list`.",
        ),
      }),
    )
    .errors(possibleErrorsOnDeletingResource)
    .handler(async ({ context, input }) => {
      const workspaceId = context.workspace.id
      const contactId = await contactIdFor(context, input.identifier)
      const current = await contactSequenceService.listByContactId({
        workspaceId,
        contactId,
      })
      if (!current.some((row) => row.sequenceId === input.sequenceId)) {
        throw notFoundException("Contact is not subscribed to this sequence")
      }
      await contactSequenceService.removeContactSequencesForContact({
        workspaceId,
        contactId,
        sequenceIds: [input.sequenceId],
        reason: "subscription_removed",
      })
    }),
}
