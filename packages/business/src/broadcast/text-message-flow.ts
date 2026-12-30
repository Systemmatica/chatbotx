/**
 * Server side of the "Text" broadcast (fork feature): the typed message is
 * wrapped into a published single-node flow in the "Рассылки" flow folder,
 * after which the broadcast is an ordinary flow broadcast, so upstream's
 * validation, plan limits, targets and worker apply unchanged.
 */
import { db } from "@chatbotx.io/database/client"
import { BROADCAST_TEXT_FLOW_FOLDER_NAME } from "@chatbotx.io/database/partials"
import { flowService } from "../flow/service"
import { folderService } from "../folder/service"
import {
  type BroadcastTextMessage,
  buildBroadcastTextFlowNode,
  buildBroadcastTextName,
} from "./text-message"

type TextBroadcastFields = {
  contentType?: "flow" | "text"
  textMessage?: BroadcastTextMessage
  flowId?: string
}

/**
 * Calls `save` with the payload the broadcast service understands. In text
 * mode the flow is created first and removed again when saving fails.
 */
export const withTextMessageFlow = async <T extends TextBroadcastFields, R>(
  workspaceId: string,
  input: T,
  save: (data: Omit<T, "contentType" | "textMessage">) => Promise<R>,
): Promise<R> => {
  const { contentType, textMessage, ...data } = input
  if (!(contentType === "text" && textMessage)) {
    return await save(data)
  }

  const folder = await db.transaction((tx) =>
    folderService.findOrCreateRootByName({
      workspaceId,
      folderType: "flow",
      name: BROADCAST_TEXT_FLOW_FOLDER_NAME,
      tx,
    }),
  )
  const node = buildBroadcastTextFlowNode(textMessage)
  const flow = await flowService.createPublished({
    workspaceId,
    data: {
      name: buildBroadcastTextName(textMessage),
      folderId: folder.id,
    },
    graph: { nodes: [node], edges: [], startNodeId: node.id },
  })

  try {
    return await save({ ...data, flowId: flow.id })
  } catch (error) {
    await flowService.deleteMany({ workspaceId, ids: [flow.id] })
    throw error
  }
}
