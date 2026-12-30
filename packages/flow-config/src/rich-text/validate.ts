import type { z } from "zod"
import { sendTextStepVersions } from "../steps/send-text"
import { isValidRichText } from "./parser"

type SendTextLike = {
  text: string
  version?: z.infer<typeof sendTextStepVersions>
}

/**
 * Shared `superRefine` body for `sendText`: validates that `v2` markup parses
 * cleanly. Length is not checked here: the field caps the stored string and
 * `refineSendTextLengthForChannel` the visible text per channel. Kept out of
 * `sendTextStepSchema` itself because that schema is also a member of
 * `z.discriminatedUnion("stepType", […])` in `nodes/send-message.ts`, which
 * requires a plain object schema — this refinement is layered on in
 * `send-text-validator.ts` instead, the same place tiktok's own refinement
 * is layered on.
 */
export const refineSendTextRichText = (
  step: SendTextLike,
  ctx: z.RefinementCtx,
): void => {
  if (
    step.version === sendTextStepVersions.enum.v2 &&
    !isValidRichText(step.text)
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Invalid rich text markup",
      path: ["text"],
    })
  }
}
