"use client"

import useSWR, { useSWRConfig } from "swr"
import { client } from "@/lib/orpc/orpc"

export const processesKey = (workspaceId: string) =>
  ["processes", workspaceId] as const

export const processKey = (workspaceId: string, processId: string) =>
  ["process", workspaceId, processId] as const

/**
 * The workspace's processes with step counts. The sidebar and the processes
 * page share one cache entry, so a new or renamed process shows up everywhere.
 */
export function useProcesses(workspaceId: string, enabled = true) {
  const { data, error, isLoading } = useSWR(
    enabled ? processesKey(workspaceId) : null,
    async () =>
      (await client.processesAPI.listProcessesAPI({ workspaceId })).data,
    { revalidateOnFocus: false },
  )
  return { processes: data ?? [], error, isLoading }
}

export function useProcess(workspaceId: string, processId: string) {
  const { data, error, isLoading, mutate } = useSWR(
    processKey(workspaceId, processId),
    () => client.processesAPI.getProcessAPI({ workspaceId, processId }),
    { revalidateOnFocus: true },
  )
  return { process: data, error, isLoading, reload: mutate }
}

/** Refreshes the list (sidebar, cards) after a change. */
export function useRefreshProcesses(workspaceId: string) {
  const { mutate } = useSWRConfig()
  return () => mutate(processesKey(workspaceId))
}
