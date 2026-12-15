"use client"

import useSWR from "swr"
import { client } from "@/lib/orpc/orpc"
import type { OutreachCardTagResource } from "../schemas"

const REFRESH_MS = 30_000

/** Kanban card tags of outreach contacts; empty for other workspaces. */
export function useOutreachCardTags(workspaceId: string, contactIds: string[]) {
  const key = contactIds.length
    ? ["outreach-card-tags", workspaceId, [...contactIds].sort().join(",")]
    : null
  const { data } = useSWR(
    key,
    async () =>
      (
        await client.outreachAPI.outreachCardTagsAPI({
          workspaceId,
          contactIds,
        })
      ).data,
    { refreshInterval: REFRESH_MS, keepPreviousData: true },
  )
  return data ?? EMPTY
}

const EMPTY: Record<string, OutreachCardTagResource[]> = {}

/** Tags that mean «someone has to do something now». */
export const needsAction = (tags: OutreachCardTagResource[] | undefined) =>
  !!tags?.some((tag) =>
    ["draft", "draftStale", "failed", "ourTurn", "stepDue", "silent"].includes(
      tag.kind,
    ),
  )
