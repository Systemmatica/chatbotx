/**
 * Fork-only public folder routes, covering every folder type. Each request
 * also needs the token scope that owns the folder type, so a contacts-only
 * token cannot rename flow or trigger folders.
 */
import { folderService } from "@chatbotx.io/business"
import {
  type FolderType,
  folderTypes,
  type WorkspaceApiTokenScope,
} from "@chatbotx.io/database/partials"
import { zodBigintAsString } from "@chatbotx.io/utils"
import { z } from "zod"
import { possibleErrorsOnMutatingResource } from "@/lib/orpc/orpc-error-helper"
import { assertTokenScope } from "@/lib/public-api/token-scope"
import { workspaceTokenAuthAPIForScope } from "@/orpc"
import { editFolderSchema } from "../schema/action"
import { folderResource } from "../schema/resource"

const workspaceTokenAuthAPI = workspaceTokenAuthAPIForScope("contacts")

const folderTypeScope = (folderType: FolderType): WorkspaceApiTokenScope => {
  if (folderType === "tag" || folderType === "customField") {
    return "contacts"
  }
  return folderType === "sequence" ? "broadcasts" : "automation"
}

export const foldersForkPublicRouter = {
  rename: workspaceTokenAuthAPI
    .route({
      method: "PATCH",
      path: "/v1/folders/{id}",
      summary: "Rename folder of any type",
      description: "Renames a folder of any type, including flow folders.",
      tags: ["Folders"],
    })
    .input(
      z.object({
        id: zodBigintAsString().describe("Folder id."),
        name: editFolderSchema.shape.name.describe("New folder name."),
      }),
    )
    .output(folderResource)
    .errors(possibleErrorsOnMutatingResource)
    .handler(async ({ context, input }) => {
      const { id, ...data } = input
      const workspaceId = context.workspace.id
      const folder = await folderService.findOrFail({ id, workspaceId })
      assertTokenScope(
        context,
        folderTypeScope(folderTypes.parse(folder.folderType)),
      )
      return await folderService.update({ workspaceId, id, data })
    }),

  move: workspaceTokenAuthAPI
    .route({
      method: "POST",
      path: "/v1/folders/move",
      summary: "Move resources into folder",
      description:
        "Moves resources of one folder type into a folder. Pass `folderId: null` to move them to the root.",
      successStatus: 204,
      tags: ["Folders"],
    })
    .input(
      z.object({
        folderType: folderTypes.describe("Kind of resources being moved."),
        ids: z
          .array(zodBigintAsString())
          .min(1)
          .max(100)
          .describe("Ids of the resources to move."),
        folderId: zodBigintAsString()
          .nullable()
          .describe("Target folder id, or null for the root."),
      }),
    )
    .errors(possibleErrorsOnMutatingResource)
    .handler(async ({ context, input }) => {
      assertTokenScope(context, folderTypeScope(input.folderType))
      await folderService.changeFolder({
        workspaceId: context.workspace.id,
        folderType: input.folderType,
        modelIds: input.ids,
        newFolderId: input.folderId ?? "",
      })
    }),
}
