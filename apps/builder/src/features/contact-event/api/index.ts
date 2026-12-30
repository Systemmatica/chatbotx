import { contactEventService } from "@chatbotx.io/business"
import { notFoundException } from "@chatbotx.io/business/errors"
import { resolveContactPermissionScope } from "@/features/contacts/permissions"
import { workspaceAuthorizedMidddleware } from "@/middlewares/auth"
import { authorizedAPI } from "@/orpc"
import {
  CONTACT_EVENT_PAGE_SIZE,
  listContactEventRequest,
  listContactEventResponse,
} from "../schemas"

export const contactEventAPI = {
  listContactEventAPI: authorizedAPI
    .route({
      method: "GET",
      path: "/workspaces/{workspaceId}/contacts/{contactId}/activity",
      summary: "List a contact's activity history (newest first)",
      tags: ["Contacts"],
    })
    .input(listContactEventRequest)
    .use(workspaceAuthorizedMidddleware, (input) => input.workspaceId)
    .output(listContactEventResponse)
    .handler(async ({ input }) => {
      // Same gate as the contact card: contacts section access, and members
      // limited to assigned conversations only see those contacts.
      const scope = await resolveContactPermissionScope(input.workspaceId)
      if (!scope) {
        throw notFoundException("Contact not found")
      }
      const page = await contactEventService.listFeed({
        workspaceId: input.workspaceId,
        contactId: input.contactId,
        accessScope: {
          restrictToAssignedUserId: scope.restrictToAssignedUserId,
        },
        cursor: input.cursor,
        limit: input.limit ?? CONTACT_EVENT_PAGE_SIZE,
      })
      return { data: page.items, nextCursor: page.nextCursor }
    }),
}
