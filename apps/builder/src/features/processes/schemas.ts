import {
  processColors,
  processItemKinds,
  processStages,
} from "@chatbotx.io/database/partials"
import { zodBigintAsString } from "@chatbotx.io/utils"
import z from "zod"
import { withWorkspaceIdSchema } from "@/features/workspaces/schema/resource"

export const processIdRequest = withWorkspaceIdSchema.extend({
  processId: zodBigintAsString(),
})

export const createProcessRequest = withWorkspaceIdSchema.extend({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(1000).nullish(),
  color: processColors.optional(),
})

export const updateProcessRequest = processIdRequest.extend({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(1000).nullish(),
  color: processColors.optional(),
})

export const processItemRequest = processIdRequest.extend({
  kind: processItemKinds,
  entityId: zodBigintAsString(),
})

export const processCandidatesRequest = withWorkspaceIdSchema.extend({
  kind: processItemKinds,
})

const itemState = z.enum(["on", "off"]).nullable()

export const processEntryResource = z.object({
  kind: processItemKinds,
  entityId: z.string(),
  name: z.string(),
  state: itemState,
  detail: z.string().nullable(),
  attached: z.boolean(),
})

const processBase = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  color: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const processSummaryResource = processBase.extend({
  stages: z.array(z.object({ stage: processStages, count: z.number() })),
  total: z.number(),
})

export const processDetailResource = processBase.extend({
  stages: z.array(
    z.object({
      stage: processStages,
      kinds: z.array(processItemKinds),
      entries: z.array(processEntryResource),
    }),
  ),
})

export const processCandidateResource = z.object({
  entityId: z.string(),
  name: z.string(),
  state: itemState,
  detail: z.string().nullable(),
})

export type ProcessSummaryResource = z.infer<typeof processSummaryResource>
export type ProcessDetailResource = z.infer<typeof processDetailResource>
export type ProcessEntryResource = z.infer<typeof processEntryResource>
export type ProcessCandidateResource = z.infer<typeof processCandidateResource>
