"use server"

import { reflinkService } from "@chatbotx.io/business"
import { zodBigintAsString } from "@chatbotx.io/utils"
import { returnValidationErrors } from "next-safe-action"
import { isValidationException } from "@/lib/errors/validation-exception"
import { workspaceActionClient } from "@/lib/safe-action"
import { updateReflinkRequest } from "../schema/action"
import { assertReflinkTargetsInWorkspace } from "./utils"

export const updateReflinkAction = workspaceActionClient
  .bindArgsSchemas([zodBigintAsString(), zodBigintAsString()])
  .inputSchema(updateReflinkRequest)
  .action(async (props) => {
    const {
      bindArgsParsedInputs: [workspaceId, id],
      parsedInput,
    } = props

    try {
      await assertReflinkTargetsInWorkspace({ workspaceId, ...parsedInput })
      await reflinkService.update({ workspaceId, id }, parsedInput)
    } catch (error) {
      if (isValidationException(error)) {
        return returnValidationErrors(updateReflinkRequest, {
          _errors: ["Validation Exception"],
          name: { _errors: [error.message] },
        })
      }

      throw error
    }
  })
