import { apiConnectConfigSchema } from "@chatbotx.io/business/integration-api/schema"
import { zodBigintAsString } from "@chatbotx.io/utils"
import { z } from "zod"

// The form submits an empty input as "", which `z.url()` rejects, so an
// untouched optional field kept the submit button disabled. Treat "" as
// "no callback URL" on both create and update.
const optionalCallbackUrl = z
  .union([z.literal("").transform(() => null), z.url()])
  .nullish()

export const createApiRequest = apiConnectConfigSchema.extend({
  workspaceId: zodBigintAsString().nullish(),
  callbackUrl: optionalCallbackUrl,
})
export type CreateApiRequest = z.infer<typeof createApiRequest>

export const updateApiRequest = apiConnectConfigSchema
  .partial()
  .extend({ callbackUrl: optionalCallbackUrl })
export type UpdateApiRequest = z.infer<typeof updateApiRequest>
