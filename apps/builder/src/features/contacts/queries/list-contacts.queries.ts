import { type CountOutcome, contactService } from "@chatbotx.io/business"
import { resolveTagReceivedAtOption } from "../lib/tag-received-at"
import type { ContactPermissionScope } from "../permissions"
import type {
  CountContactsRequest,
  ListContactsRequest,
  ListContactsTableResponse,
} from "../schema/query"
import { resolveContactAvatars } from "./resolve-contact-avatars"

export async function listContacts(
  input: ListContactsRequest,
  scope: ContactPermissionScope,
): Promise<ListContactsTableResponse> {
  // Full relations, not the narrow table projection: the table renders tag
  // chips and custom field columns, and groups rows by them.
  const result = await contactService.list({
    ...input,
    scope,
    tagReceivedAt: resolveTagReceivedAtOption(input),
  })
  // Soft-deleted tags stay linked until cleanup; never show them.
  // The service types bare rows; the relations are part of its default query.
  const rows = (
    result.data as unknown as ListContactsTableResponse["data"]
  ).map((contact) => ({
    ...contact,
    tags: contact.tags?.filter((tag) => !tag.deletedAt),
  }))

  return {
    ...result,
    data: await resolveContactAvatars(rows, input.workspaceId),
  }
}

export async function countContacts(
  input: CountContactsRequest,
  scope: ContactPermissionScope,
): Promise<CountOutcome> {
  return await contactService.count({ ...input, scope })
}
