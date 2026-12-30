import { createId } from "@chatbotx.io/utils"
import { TEXT_FORMATTING_DESCRIPTION } from "@chatbotx.io/utils/text-formatting"
import { z } from "zod"
import { countMessageCharacters } from "../channel-rules/characters"
import { SEND_TEXT_MAX } from "../channel-rules/send-text-length-rules"
import { flowValidationCodes } from "../validation-codes"
import { baseStepSchema } from "./base"
import { buttonStepSchema } from "./button"
import { stepTypes } from "./step-action"

export const sendTextStepVersions = z.enum(["v1", "v2"])
export type SendTextStepVersionSchema = z.infer<typeof sendTextStepVersions>

/**
 * The schema caps at the widest limit any channel accepts, because it has no
 * channel to check — the author's actual limit is enforced per channel by
 * `refineSendTextLengthForChannel`, wired into `sendTextValidator`.
 *
 * Measured with `countMessageCharacters`, not `.max()`: zod counts UTF-16 code
 * units, so an emoji built from a surrogate pair would count twice here while
 * the editor's counter and every per-channel rule count it once. An emoji-heavy
 * message would then read `3500/6000` in the editor and still fail this cap.
 * Raising the shared code keeps that failure mapped to `messages.<code>` rather
 * than surfacing a raw zod "too big" string.
 *
 * The check stays on the field: wrapping the object in a `superRefine` would
 * make it a ZodEffects and break the `z.discriminatedUnion("stepType", …)` that
 * `sendMessageNodeSchema` builds from it.

 * The field cap counts the stored string; the visible-length rules for `v2`
 * rich text live in `refineSendTextRichText` / `refineSendTextLengthForChannel`.
 */
export const sendTextStepSchema = baseStepSchema.extend({
  stepType: z
    .literal(stepTypes.enum.sendText)
    .describe('Step type discriminator: "sendText" (sends a text message).'),
  // Absent = legacy plain text ("v1") — see docs/rich-text-design.md.
  version: sendTextStepVersions
    .optional()
    .describe('Text format: "v2" is rich text markup; omit for plain text.'),
  text: z
    .string()
    .trim()
    .min(1)
    .refine(
      (value) => countMessageCharacters(value) <= SEND_TEXT_MAX,
      flowValidationCodes.sendTextTooLongForChannel,
    )
    .describe(
      `Message text. May include \`{{variable}}\` placeholders; the maximum length depends on the target channel. ${TEXT_FORMATTING_DESCRIPTION}`,
    ),
  buttons: z
    .array(buttonStepSchema)
    .describe(
      "Buttons attached to the message (use [] for none). Per-channel button limits apply.",
    ),
})

export type SendTextStepSchema = z.infer<typeof sendTextStepSchema>

/**
 * `version` defaults to `"v2"` only when the caller supplies no `text` of
 * its own — that's the shape of the one call site that creates a genuinely
 * blank step for a human to type into (the builder's "add step" menu,
 * `allSteps[stepType].defaultFn(menuItem.props)` with no props). Every other
 * caller (`apps/worker`'s rich-response mirroring of a foreign platform's
 * message, `packages/business`'s appointment-confirmation text, tests
 * constructing fixtures) supplies `text` up front — that text was never
 * authored through the rich editor, so it stays legacy plain text ("v1")
 * unless the caller explicitly opts into `version: "v2"` itself. Getting
 * this backwards would mean AI/external plain text — which can contain a
 * bare "<" or "&" — gets run through the rich-text parser downstream.
 */
export const sendTextStepDefaultFn = (
  props: Partial<SendTextStepSchema> = {},
): SendTextStepSchema => ({
  text: "",
  buttons: [],
  version: props.text === undefined ? sendTextStepVersions.enum.v2 : undefined,
  ...props,
  id: createId(),
  stepType: stepTypes.enum.sendText,
})
