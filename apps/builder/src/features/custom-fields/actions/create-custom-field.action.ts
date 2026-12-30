"use server"

import { customFieldService } from "@chatbotx.io/business"
import { ChatbotXException } from "@chatbotx.io/business/errors"
import { zodBigintAsString } from "@chatbotx.io/utils"
import { returnValidationErrors } from "next-safe-action"
import { workspaceActionClient } from "@/lib/safe-action"
import { createCustomFieldFormRequest } from "../schema/action"
export const createCustomFieldAction = workspaceActionClient
  .bindArgsSchemas([zodBigintAsString()])
  .inputSchema(createCustomFieldFormRequest)
  .action(async ({ bindArgsParsedInputs: [workspaceId], parsedInput }) => {
    try {
      await customFieldService.create({ workspaceId, data: parsedInput })
    } catch (error) {
      if (error instanceof ChatbotXException && error.code === "validation") {
        returnValidationErrors(createCustomFieldFormRequest, {
          _errors: ["Validation Exception"],
          name: { _errors: [error.message] },
        })
      }
      throw error
    }
  })
