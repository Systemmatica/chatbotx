import { index, integer, pgTable, text, uniqueIndex } from "drizzle-orm/pg-core"
import { bigintAsString, sharedColumns } from "../partials/shared"
import { workspaceModel } from "./workspace"

/**
 * A business process ("Заявки организаторам", "Клиенты"...): the core screen
 * of the builder. It groups the regular objects (channels, flows, sequences,
 * broadcasts, boards...) that serve one business task, see `processItemModel`.
 */
export const processModel = pgTable(
  "Process",
  {
    ...sharedColumns,
    workspaceId: bigintAsString()
      .notNull()
      .references(() => workspaceModel.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    name: text().notNull(),
    description: text(),
    color: text().notNull().default("blue"),
    position: integer().notNull().default(0),
  },
  (table) => [
    index("Process_workspaceId_idx").using(
      "btree",
      table.workspaceId.asc().nullsLast(),
    ),
  ],
)

/**
 * One object put into a process. `entityId` points at the row of the table
 * `kind` names (see `processItemKinds`); there is no foreign key because the
 * target table varies, so the service drops items whose object is gone.
 */
export const processItemModel = pgTable(
  "ProcessItem",
  {
    ...sharedColumns,
    processId: bigintAsString()
      .notNull()
      .references(() => processModel.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    workspaceId: bigintAsString()
      .notNull()
      .references(() => workspaceModel.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    kind: text().notNull(),
    entityId: bigintAsString().notNull(),
  },
  (table) => [
    uniqueIndex("ProcessItem_processId_kind_entityId_key").using(
      "btree",
      table.processId.asc().nullsLast(),
      table.kind.asc().nullsLast(),
      table.entityId.asc().nullsLast(),
    ),
    index("ProcessItem_workspaceId_kind_entityId_idx").using(
      "btree",
      table.workspaceId.asc().nullsLast(),
      table.kind.asc().nullsLast(),
      table.entityId.asc().nullsLast(),
    ),
  ],
)
