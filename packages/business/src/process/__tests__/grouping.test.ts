import { describe, expect, it } from "vitest"
import {
  groupProcessEntries,
  mergeProcessEntries,
  type ProcessEntry,
} from "../grouping"

const entry = (
  kind: ProcessEntry["kind"],
  entityId: string,
  attached = true,
  name = entityId,
): ProcessEntry => ({
  kind,
  entityId,
  name,
  state: null,
  detail: null,
  attached,
})

describe("mergeProcessEntries", () => {
  it("keeps an object that is attached and linked once, as attached", () => {
    const merged = mergeProcessEntries(
      [entry("sequence", "1")],
      [entry("sequence", "1", false), entry("keyword", "2", false)],
    )
    expect(merged).toEqual([
      entry("sequence", "1"),
      entry("keyword", "2", false),
    ])
  })

  it("drops duplicated links", () => {
    const merged = mergeProcessEntries(
      [],
      [entry("kanbanBoard", "5", false), entry("kanbanBoard", "5", false)],
    )
    expect(merged).toHaveLength(1)
  })
})

describe("groupProcessEntries", () => {
  it("returns the four steps in order even when empty", () => {
    expect(groupProcessEntries([]).map((g) => g.stage)).toEqual([
      "entry",
      "reply",
      "nurture",
      "track",
    ])
  })

  it("puts each kind into its step, attached first", () => {
    const groups = groupProcessEntries([
      entry("broadcast", "b"),
      entry("flow", "f2", false, "Б"),
      entry("flow", "f1", true, "А"),
      entry("inbox", "i"),
      entry("kanbanBoard", "k"),
      entry("sequence", "s"),
    ])
    expect(groups[0].entries.map((e) => e.entityId)).toEqual(["i"])
    expect(groups[1].entries.map((e) => e.entityId)).toEqual(["f1", "f2"])
    expect(groups[2].entries.map((e) => e.entityId)).toEqual(["s", "b"])
    expect(groups[3].entries.map((e) => e.entityId)).toEqual(["k"])
  })
})
