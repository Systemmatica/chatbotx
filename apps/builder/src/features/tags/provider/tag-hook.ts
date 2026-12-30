import type { SelectOption } from "@chatbotx.io/ui/components/form/select-field"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useCallback, useMemo } from "react"
import { useWorkspaceId } from "@/hooks/routing"
import { getTagChipClassName } from "@/lib/label-colors"
import { orpc } from "@/lib/orpc/query"
import { maxPerPage } from "@/lib/shared-request"

export const useTags = (
  workspaceId: string | undefined,
  options?: { enabled?: boolean },
) =>
  useQuery(
    orpc.tagsAPI.privateListWorkspaceTagsAPI.queryOptions({
      input: { workspaceId: workspaceId ?? "", perPage: maxPerPage },
      enabled: Boolean(workspaceId) && (options?.enabled ?? true),
      select: (res) => res.data,
    }),
  )

/** Call after create/update/delete so every reader refetches. */
export const useInvalidateTags = () => {
  const queryClient = useQueryClient()
  return useCallback(
    () => queryClient.invalidateQueries({ queryKey: orpc.tagsAPI.key() }),
    [queryClient],
  )
}

export const useTagOptions = (): string[] => {
  const workspaceId = useWorkspaceId()
  const { data } = useTags(workspaceId)

  return useMemo(() => (data ?? []).map((tag) => tag.name), [data])
}

/**
 * Chip classes for a tag name, for inputs that only know names (e.g.
 * `TagsInputField`). Unknown names (typed but not yet created) still get
 * their deterministic color, matching what the server will assign.
 */
export const useTagChipClassName = (): ((name: string) => string) => {
  const workspaceId = useWorkspaceId()
  const { data } = useTags(workspaceId)
  const colorByName = useMemo(
    () => new Map((data ?? []).map((tag) => [tag.name, tag.color] as const)),
    [data],
  )

  return useCallback(
    (name: string) => getTagChipClassName(colorByName.get(name), name),
    [colorByName],
  )
}

export const useTagSelectOptions = ({
  prefix,
}: {
  prefix?: string
} = {}): SelectOption[] => {
  const workspaceId = useWorkspaceId()
  const { data } = useTags(workspaceId)

  return useMemo(
    () =>
      (data ?? []).map((tag) => ({
        label: tag.name,
        value: prefix ? `${prefix}:${tag.id}` : tag.id,
        style: tag.color
          ? { badgeColor: `${tag.color}33`, iconColor: tag.color }
          : undefined,
      })),
    [data, prefix],
  )
}
