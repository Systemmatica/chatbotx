"use server"

import {
  contactNoteService,
  staffNotificationService,
} from "@chatbotx.io/business"
import type { UserModel } from "@chatbotx.io/database/types"
import { zodBigintAsString } from "@chatbotx.io/utils"
import { extractMentionedUserIds } from "@chatbotx.io/utils/mentions"
import { requireContactPermissionScope } from "@/features/contacts/permissions"
import { workspaceActionClient } from "@/lib/safe-action"
import { addContactNoteRequest } from "../schema/action"

export const createContactNoteAction = workspaceActionClient
  .bindArgsSchemas([zodBigintAsString(), zodBigintAsString()])
  .inputSchema(addContactNoteRequest)
  .action(
    async ({
      bindArgsParsedInputs: [workspaceId, contactId],
      parsedInput,
      ctx,
    }) => {
      const accessScope = await requireContactPermissionScope(workspaceId)
      const userId = (ctx.user as UserModel).id
      const note = await contactNoteService.create({
        workspaceId,
        contactId,
        accessScope,
        createdById: userId,
        text: parsedInput.text,
      })

      // Best-effort (never throws): @mentioned members get a Telegram message.
      await staffNotificationService.notifyNoteMention({
        workspaceId,
        contactId,
        authorUserId: userId,
        text: parsedInput.text,
        mentionedUserIds: extractMentionedUserIds(parsedInput.text),
      })

      return note
    },
  )
