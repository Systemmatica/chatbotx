"use server"

import {
  contactNoteService,
  staffNotificationService,
} from "@chatbotx.io/business"
import type { UserModel } from "@chatbotx.io/database/types"
import { zodBigintAsString } from "@chatbotx.io/utils"
import { newlyMentionedUserIds } from "@chatbotx.io/utils/mentions"
import { requireContactPermissionScope } from "@/features/contacts/permissions"
import { workspaceActionClient } from "@/lib/safe-action"
import { updateContactNoteRequest } from "../schema/action"

export const editContactNoteAction = workspaceActionClient
  .bindArgsSchemas([zodBigintAsString(), zodBigintAsString()])
  .inputSchema(updateContactNoteRequest)
  .action(
    async ({
      bindArgsParsedInputs: [workspaceId, contactId],
      parsedInput,
      ctx,
    }) => {
      const accessScope = await requireContactPermissionScope(workspaceId)
      // Read before the update so only mentions added by this edit notify.
      // The text is never returned; the service below enforces access.
      const previousText = await contactNoteService.findText({
        contactId,
        noteId: parsedInput.contactNoteId,
      })
      const note = await contactNoteService.update({
        workspaceId,
        contactId,
        accessScope,
        noteId: parsedInput.contactNoteId,
        text: parsedInput.text,
      })

      if (parsedInput.text !== undefined) {
        // Best-effort (never throws).
        await staffNotificationService.notifyNoteMention({
          workspaceId,
          contactId,
          authorUserId: (ctx.user as UserModel).id,
          text: parsedInput.text,
          mentionedUserIds: newlyMentionedUserIds(
            previousText ?? "",
            parsedInput.text,
          ),
        })
      }

      return note
    },
  )
