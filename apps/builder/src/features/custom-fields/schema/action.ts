import {
  customFieldOptionsSchema,
  customFieldTypes,
  isSelectCustomFieldType,
} from "@chatbotx.io/database/partials"
import { zodFieldName } from "@chatbotx.io/flow-config"
import { zodBigintAsString } from "@chatbotx.io/utils"
import { z } from "zod"
import { customFieldIconSchema } from "../lib/custom-field-icon-names"

export const createCustomFieldRequest = z.object({
  name: zodFieldName().describe(
    "Custom field name, used to reference it in flows.",
  ),
  type: customFieldTypes.describe("Custom field data type."),
  folderId: zodBigintAsString()
    .nullish()
    .describe("Folder to place the field in, or null for root-level."),
  description: z.string().nullish().describe("Optional internal description."),
  icon: customFieldIconSchema
    .nullish()
    .describe("Lucide icon name; null uses the icon of the field type."),
  options: customFieldOptionsSchema
    .nullish()
    .describe(
      "Choices of a select or multiSelect field; ignored for other types.",
    ),
})
export type CreateCustomFieldRequest = z.infer<typeof createCustomFieldRequest>

/**
 * UI/action variant: a select field needs at least one option to be usable.
 * Kept separate because zod refuses `pick` on refined objects, and the public
 * API builds on the plain schema.
 */
export const createCustomFieldFormRequest =
  createCustomFieldRequest.superRefine((data, ctx) => {
    if (isSelectCustomFieldType(data.type) && !data.options?.length) {
      ctx.addIssue({
        code: "custom",
        message: "Add at least one option",
        path: ["options"],
      })
    }
  })

export const updateCustomFieldRequest = z.object({
  name: zodFieldName().describe("New custom field name."),
  description: z.string().optional().describe("Optional internal description."),
  folderId: zodBigintAsString()
    .nullish()
    .describe("Folder to place the field in, or null for root-level."),
  icon: customFieldIconSchema
    .nullish()
    .describe("Lucide icon name; null resets to the icon of the field type."),
  options: customFieldOptionsSchema
    .optional()
    .describe(
      "Full option list of a select or multiSelect field (omit to keep it). Options are matched by id, so a changed label renames stored values.",
    ),
})
export type UpdateCustomFieldRequest = z.infer<typeof updateCustomFieldRequest>
