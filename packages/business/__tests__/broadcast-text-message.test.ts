import { BROADCAST_TEXT_FLOW_FOLDER_NAME } from "@chatbotx.io/database/partials"
import {
  sendMessageNodeSchema,
  sendTextValidator,
} from "@chatbotx.io/flow-config"
import { beforeEach, describe, expect, test, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  findOrCreateRootByName: vi.fn(),
  createPublished: vi.fn(),
  deleteMany: vi.fn(),
}))

const tx = {}
vi.mock("@chatbotx.io/database/client", () => ({
  db: { transaction: async (fn: (client: unknown) => unknown) => await fn(tx) },
}))
vi.mock("../src/folder/service", () => ({
  folderService: { findOrCreateRootByName: mocks.findOrCreateRootByName },
}))
vi.mock("../src/flow/service", () => ({
  flowService: {
    createPublished: mocks.createPublished,
    deleteMany: mocks.deleteMany,
  },
}))

const { withTextMessageFlow } = await import(
  "../src/broadcast/text-message-flow"
)
const { buildBroadcastTextFlowNode, buildBroadcastTextName } = await import(
  "../src/broadcast/text-message"
)

describe("withTextMessageFlow", () => {
  const input = {
    contentType: "text" as const,
    channel: "telegram",
    textMessage: {
      text: "<b>Ребята, привет!</b> Вы остановились на этом шаге",
      version: "v2" as const,
      buttons: [{ label: "Продолжить", url: "https://example.com/step" }],
    },
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.findOrCreateRootByName.mockResolvedValue({ id: "folder-1" })
    mocks.createPublished.mockResolvedValue({ id: "flow-1" })
  })

  test("publishes a one-block flow in the broadcasts folder and saves the broadcast with it", async () => {
    const save = vi.fn().mockResolvedValue("saved")

    expect(await withTextMessageFlow("workspace-1", input, save)).toBe("saved")

    expect(mocks.findOrCreateRootByName).toHaveBeenCalledWith({
      workspaceId: "workspace-1",
      folderType: "flow",
      name: BROADCAST_TEXT_FLOW_FOLDER_NAME,
      tx,
    })
    const [{ workspaceId, data, graph }] = mocks.createPublished.mock.calls[0]
    expect(workspaceId).toBe("workspace-1")
    expect(data).toEqual({
      name: "Ребята, привет! Вы остановились на этом шаге",
      folderId: "folder-1",
    })
    expect(graph.edges).toEqual([])
    expect(graph.nodes).toHaveLength(1)
    expect(graph.startNodeId).toBe(graph.nodes[0].id)
    expect(graph.nodes[0].data.details.steps).toEqual([
      expect.objectContaining({
        stepType: "sendText",
        version: "v2",
        text: input.textMessage.text,
        buttons: [
          expect.objectContaining({
            label: "Продолжить",
            buttonType: "openWebsite",
            beforeStep: expect.objectContaining({
              stepType: "openWebsite",
              url: "https://example.com/step",
            }),
          }),
        ],
      }),
    ])
    expect(save).toHaveBeenCalledWith({ channel: "telegram", flowId: "flow-1" })
    expect(mocks.deleteMany).not.toHaveBeenCalled()
  })

  test("removes the flow again when the broadcast is not saved", async () => {
    const save = vi.fn().mockRejectedValue(new Error("save failed"))

    await expect(
      withTextMessageFlow("workspace-1", input, save),
    ).rejects.toThrow("save failed")

    expect(mocks.deleteMany).toHaveBeenCalledWith({
      workspaceId: "workspace-1",
      ids: ["flow-1"],
    })
  })

  test("a flow broadcast is saved as is, without creating a flow", async () => {
    const save = vi.fn().mockResolvedValue("saved")

    await withTextMessageFlow(
      "workspace-1",
      { contentType: "flow", flowId: "flow-9" },
      save,
    )

    expect(save).toHaveBeenCalledWith({ flowId: "flow-9" })
    expect(mocks.createPublished).not.toHaveBeenCalled()
  })
})

describe("buildBroadcastTextFlowNode", () => {
  test("produces a node accepted by the flow publish schemas", () => {
    const node = buildBroadcastTextFlowNode({
      text: "Привет, <i>{{first_name}}</i>!",
      version: "v2",
      buttons: [
        { label: "Сайт", url: "https://example.com" },
        { label: "Запись", url: "{{booking_link}}" },
      ],
    })

    expect(sendMessageNodeSchema.safeParse(node).success).toBe(true)
    const [step] = node.data.details.steps
    expect(sendTextValidator.omnichannel.safeParse(step).success).toBe(true)
    expect(node.data.isStartNode).toBe(true)
  })

  test("defaults to rich text v2 and no buttons", () => {
    const node = buildBroadcastTextFlowNode({ text: "Hello" })
    const [step] = node.data.details.steps
    expect(step).toMatchObject({ version: "v2", buttons: [] })
  })
})

describe("buildBroadcastTextName", () => {
  test("collapses whitespace and truncates long text", () => {
    const name = buildBroadcastTextName({
      text: `Line one\n\n${"x".repeat(100)}`,
      version: "v2",
    })
    expect(name.startsWith("Line one x")).toBe(true)
    expect(Array.from(name)).toHaveLength(60)
    expect(name.endsWith("…")).toBe(true)
  })
})
