import { defineRelationsPart } from "drizzle-orm"
// biome-ignore lint/performance/noNamespaceImport: drizzle schema
import * as schema from "../schema"

export const processRelations = defineRelationsPart(schema, (r) => ({
  processModel: {
    workspace: r.one.workspaceModel({
      from: r.processModel.workspaceId,
      to: r.workspaceModel.id,
      optional: false,
    }),
    items: r.many.processItemModel({
      from: r.processModel.id,
      to: r.processItemModel.processId,
    }),
  },
  processItemModel: {
    process: r.one.processModel({
      from: r.processItemModel.processId,
      to: r.processModel.id,
      optional: false,
    }),
  },
}))
