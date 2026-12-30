import { defineRelationsPart } from "drizzle-orm"
// biome-ignore lint/performance/noNamespaceImport: drizzle schema
import * as schema from "../schema"

export const contactEventRelations = defineRelationsPart(schema, (r) => ({
  contactEventModel: {
    workspace: r.one.workspaceModel({
      from: r.contactEventModel.workspaceId,
      to: r.workspaceModel.id,
      optional: false,
    }),
    contact: r.one.contactModel({
      from: r.contactEventModel.contactId,
      to: r.contactModel.id,
      optional: false,
    }),
    actorUser: r.one.userModel({
      from: r.contactEventModel.actorUserId,
      to: r.userModel.id,
    }),
  },
}))
