import { contactService, currentFlowStepService } from "@chatbotx.io/business"
import { maskContactInboxIdentifier } from "@chatbotx.io/business/contact-utils"
import type { CustomFieldType } from "@chatbotx.io/database/partials"
import { getStoredContactInboxProfileSnapshots } from "@chatbotx.io/variables/contact-profile-snapshot"
import { readContactInboxProfiles } from "../lib/contact-inbox-profiles"
import type { ContactPermissionScope } from "../permissions"
import { maskContactEmailAndPhone } from "../permissions"
import type { GetContactRequest, GetContactResponse } from "../schema/query"
import { resolveContactAvatars } from "./resolve-contact-avatars"

type GetContactOptions = {
  /**
   * Whether the channel profile facts (follower count…) are read live from
   * the channel (waits up to a few seconds) or from the stored columns only.
   * Default live; first-paint seeding passes false so it never waits.
   */
  liveProfiles?: boolean
}

/**
 * Loads one contact using the caller-resolved scope so assignment and PII
 * restrictions are applied consistently across every caller.
 */
export async function getContact(
  input: GetContactRequest,
  scope: ContactPermissionScope,
  { liveProfiles = true }: GetContactOptions = {},
): Promise<GetContactResponse> {
  const contact = await contactService.findDetailOrFail({
    workspaceId: input.workspaceId,
    id: input.contactId,
    accessScope: { restrictToAssignedUserId: scope.restrictToAssignedUserId },
  })
  const [[contactWithResolvedAvatar], contactInboxProfiles] = await Promise.all(
    [
      resolveContactAvatars([contact], input.workspaceId, {
        contactInboxes: contact.contactInboxes,
      }),
      liveProfiles
        ? readContactInboxProfiles(contact.contactInboxes, input.workspaceId)
        : getStoredContactInboxProfileSnapshots(contact.contactInboxes),
    ],
  )

  const {
    contactCustomFields,
    contactInboxes,
    conversation,
    displayName: _displayName,
    ...contactFields
  } = contactWithResolvedAvatar
  const visibleContactFields = scope.canViewEmailAndPhone
    ? contactFields
    : maskContactEmailAndPhone(contactFields)

  // A WhatsApp or email identity IS the phone or the address: hidden with them.
  const visibleContactInboxes = scope.canViewEmailAndPhone
    ? contactInboxes
    : contactInboxes.map(maskContactInboxIdentifier)

  const currentFlowStep = await currentFlowStepService.resolveForContact({
    workspaceId: input.workspaceId,
    contactId: contact.id,
  })

  return {
    ...visibleContactFields,
    currentFlowStep,
    contactInboxes: visibleContactInboxes.toSorted(
      (a, b) =>
        (b.lastMessageAt?.getTime() ?? 0) - (a.lastMessageAt?.getTime() ?? 0),
    ),
    conversationId: conversation?.id ?? null,
    contactInboxProfiles: contactInboxProfiles.map((profile) => ({
      contactInboxId: profile.contactInboxId,
      followsBusiness: profile.followsBusiness,
      followerCount: profile.followerCount,
    })),
    customFields: contactCustomFields.map((ccf) => ({
      ...ccf.customField,
      type: ccf.customField.type as CustomFieldType,
      value: ccf.value,
    })),
  }
}
