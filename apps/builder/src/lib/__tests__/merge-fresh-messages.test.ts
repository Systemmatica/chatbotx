import { describe, expect, it } from "vitest"
import { mergeFreshMessages } from "../merge-fresh-messages"

type TestMessage = {
  id: string
  createdAt: string
  text: string
  messageType: string
  sourceId: string | null
  sendError: string | null
  clientId?: string
}

const msg = (
  id: string,
  minute: number,
  extra: Record<string, unknown> = {},
): TestMessage => ({
  id,
  createdAt: new Date(Date.UTC(2026, 11, 15, 10, minute)).toISOString(),
  text: `t${id}`,
  messageType: "incoming",
  sourceId: `tg:1:${id}`,
  sendError: null,
  ...extra,
})

describe("mergeFreshMessages", () => {
  it("keeps the same array when nothing changed", () => {
    const current = [msg("1", 1), msg("2", 2)]
    expect(mergeFreshMessages(current, [msg("2", 2)])).toBe(current)
  })

  it("adds messages written by an outside sync in time order", () => {
    const merged = mergeFreshMessages(
      [msg("1", 1), msg("3", 3)],
      [msg("2", 2), msg("4", 4)],
    )
    expect(merged.map((m) => m.id)).toEqual(["1", "2", "3", "4"])
  })

  it("takes the server copy of a known message", () => {
    const merged = mergeFreshMessages(
      [msg("1", 1)],
      [msg("1", 1, { text: "edited" })],
    )
    expect(merged[0].text).toBe("edited")
  })

  it("replaces an unconfirmed typed message instead of duplicating it", () => {
    const typed = msg("tmp", 5, {
      messageType: "outgoing",
      sourceId: null,
      clientId: "c1",
      text: "hi",
    })
    const server = msg("9", 5, {
      messageType: "outgoing",
      sourceId: null,
      text: "hi",
    })
    const merged = mergeFreshMessages([msg("1", 1), typed], [server])
    expect(merged.map((m) => m.id)).toEqual(["1", "9"])
    expect(merged[1].clientId).toBe("c1")
  })
})
