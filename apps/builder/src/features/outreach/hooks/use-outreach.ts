"use client"

import useSWR from "swr"
import { client } from "@/lib/orpc/orpc"

export const outreachKey = (workspaceId: string, contactId: string) =>
  ["outreach", workspaceId, contactId] as const

/**
 * Outreach state of the open chat. Polls while a reply waits for the sync
 * script on Petr's Mac, slower otherwise, so status and drafts stay current.
 */
export function useOutreach(workspaceId: string, contactId: string | null) {
  const { data, isLoading, mutate } = useSWR(
    contactId ? outreachKey(workspaceId, contactId) : null,
    async () =>
      (
        await client.outreachAPI.getOutreachAPI({
          workspaceId,
          contactId: contactId as string,
        })
      ).data,
    {
      revalidateOnFocus: true,
      refreshInterval: (latest) =>
        latest?.sendState === "Ждёт отправки" ? 5000 : 20_000,
    },
  )
  return { state: data ?? null, isLoading, reload: mutate }
}
