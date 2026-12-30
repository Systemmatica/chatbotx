/**
 * Fork-only public contact routes, merged in `routers/public.ts`. Upstream
 * dropped this one in v2.4.0; the outreach sync and the HR mirror still use it.
 */
import { contactCustomFieldService } from "@chatbotx.io/business"
import { zodBigintAsString } from "@chatbotx.io/utils"
import { z } from "zod"
import { possibleErrorsOnWritingContactFields } from "@/lib/orpc/orpc-error-helper"
import { publicContactIdentifier } from "@/lib/public-api/contact-identifier"
import { contactIdFor } from "@/lib/public-api/member-scope"
import { workspaceTokenAuthAPIForScope } from "@/orpc"

const workspaceTokenAuthAPI = workspaceTokenAuthAPIForScope("contacts")

const MAX_FIELDS_PER_REQUEST = 20

export const contactsForkPublicRouter = {
  setCustomFields: workspaceTokenAuthAPI
    .route({
      method: "PUT",
      path: "/v1/contacts/{identifier}/custom-fields",
      summary: "Set several contact custom fields",
      description:
        "Stores the given values on the contact identified by `identifier`, each field addressed by id. Fields that are not listed keep their values. Use `contacts.applyCustomFieldOperations` to address fields by name or to change a value relatively.",
      successStatus: 204,
      tags: ["Contacts"],
    })
    .input(
      z.object({
        identifier: publicContactIdentifier,
        fields: z
          .array(
            z.object({
              customFieldId: zodBigintAsString().describe(
                "Custom field to write. Get it from `customFields.list`.",
              ),
              value: z.string().trim().describe("Value to store."),
            }),
          )
          .min(1)
          .max(MAX_FIELDS_PER_REQUEST)
          .describe("Values to store, one entry per field."),
      }),
    )
    .errors(possibleErrorsOnWritingContactFields)
    .handler(async ({ context, input }) => {
      const contactId = await contactIdFor(context, input.identifier)
      await contactCustomFieldService.setValues({
        workspaceId: context.workspace.id,
        contactId,
        fields: input.fields,
      })
    }),
}
