import {
  contactEventService,
  tagService,
  tagSyncService,
} from "@chatbotx.io/business"
import { succeeded, type TriggerActionHandler } from "./types"

export const addTag: TriggerActionHandler = async ({
  context,
  conversation,
}) => {
  const tagIds = context.action.tagIds as string[]
  const { workspaceId } = context
  const newlyLinked = await tagService.attachExistingToContactForTrigger({
    workspaceId,
    contactId: conversation.contactId,
    tagIds,
  })

  for (const link of newlyLinked) {
    await tagSyncService.enqueueAttach({
      workspaceId,
      contactId: conversation.contactId,
      tagId: link.tagId,
    })
  }
  // Trigger actions do not emit tag events (loop guard), so the contact
  // history is written here. Best-effort, never throws.
  if (newlyLinked.length > 0) {
    await contactEventService.recordTagEvents({
      workspaceId,
      contactId: conversation.contactId,
      tagIds: newlyLinked.map((link) => link.tagId),
      type: "tagAdded",
      actor: { type: "bot" },
    })
  }
  return succeeded
}

export const removeTag: TriggerActionHandler = async ({
  context,
  conversation,
}) => {
  const tagIds = context.action.tagIds as string[]
  const { workspaceId } = context
  if (tagIds.length > 0) {
    await tagService.detachFromContactForTrigger({
      workspaceId,
      contactId: conversation.contactId,
      tagIds,
    })
    // Channel cleanup (unassign + delete ContactToTagChannel) runs in the queue.
    for (const tagId of tagIds) {
      await tagSyncService.enqueueDetach({
        workspaceId,
        contactId: conversation.contactId,
        tagId,
      })
    }
    await contactEventService.recordTagEvents({
      workspaceId,
      contactId: conversation.contactId,
      tagIds,
      type: "tagRemoved",
      actor: { type: "bot" },
    })
  }
  return succeeded
}
