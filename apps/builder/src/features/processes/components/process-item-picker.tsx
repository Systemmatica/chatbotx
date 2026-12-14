"use client"

import {
  type ProcessItemKind,
  type ProcessStage,
  processStageKinds,
} from "@chatbotx.io/database/partials"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@chatbotx.io/ui/components/ui/dialog"
import { Input } from "@chatbotx.io/ui/components/ui/input"
import { cn } from "@chatbotx.io/ui/lib/utils"
import {
  CheckIcon,
  ExternalLinkIcon,
  Loader2Icon,
  PlusIcon,
  SearchIcon,
} from "lucide-react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useMemo, useState } from "react"
import useSWR from "swr"
import { client } from "@/lib/orpc/orpc"
import { kindIcons, kindListHref } from "../lib/kinds"

type ProcessItemPickerProps = {
  workspaceId: string
  stage: ProcessStage
  initialKind?: ProcessItemKind
  open: boolean
  onOpenChange: (open: boolean) => void
  /** `kind:entityId` of the objects already put into the process by hand. */
  attachedIds: Set<string>
  onAttach: (kind: ProcessItemKind, entityId: string) => Promise<void>
}

export function ProcessItemPicker({
  workspaceId,
  stage,
  initialKind,
  open,
  onOpenChange,
  attachedIds,
  onAttach,
}: ProcessItemPickerProps) {
  const t = useTranslations("processes")
  const kinds = processStageKinds[stage]
  const [kind, setKind] = useState<ProcessItemKind>(initialKind ?? kinds[0])
  const [query, setQuery] = useState("")
  const [pending, setPending] = useState<string | null>(null)

  const { data, isLoading } = useSWR(
    ["process-candidates", workspaceId, kind],
    async () =>
      (
        await client.processesAPI.listProcessCandidatesAPI({
          workspaceId,
          kind,
        })
      ).data,
  )

  const candidates = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const all = data ?? []
    return needle
      ? all.filter((item) => item.name.toLowerCase().includes(needle))
      : all
  }, [data, query])

  const add = async (entityId: string) => {
    setPending(entityId)
    await onAttach(kind, entityId)
    setPending(null)
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="gap-0 p-0 sm:max-w-lg">
        <DialogHeader className="border-b px-5 py-4">
          <DialogTitle>
            {t("picker.title", { stage: t(`stages.${stage}.title`) })}
          </DialogTitle>
        </DialogHeader>

        {kinds.length > 1 ? (
          <div className="flex flex-wrap gap-1.5 border-b px-5 py-3">
            {kinds.map((option) => {
              const Icon = kindIcons[option]
              return (
                <button
                  className={cn(
                    "flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition",
                    option === kind
                      ? "border-foreground bg-foreground text-background"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                  key={option}
                  onClick={() => {
                    setKind(option)
                    setQuery("")
                  }}
                  type="button"
                >
                  <Icon className="size-3.5" />
                  {t(`kinds.${option}`)}
                </button>
              )
            })}
          </div>
        ) : null}

        <div className="relative border-b px-5 py-3">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-8 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            className="pl-9"
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("picker.search")}
            value={query}
          />
        </div>

        <div className="max-h-80 overflow-y-auto px-2 py-2">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : null}
          {!isLoading && candidates.length === 0 ? (
            <p className="px-3 py-8 text-center text-muted-foreground text-sm">
              {(data ?? []).length === 0
                ? t("picker.empty")
                : t("picker.nothingFound")}
            </p>
          ) : null}
          {candidates.map((item) => {
            const added = attachedIds.has(`${kind}:${item.entityId}`)
            const Icon = kindIcons[kind]
            return (
              <button
                className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left transition hover:bg-muted disabled:cursor-default disabled:hover:bg-transparent"
                disabled={added || pending !== null}
                key={item.entityId}
                onClick={() => add(item.entityId)}
                type="button"
              >
                <Icon className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate text-sm">
                  {item.name}
                </span>
                {item.state === "off" ? (
                  <span className="text-muted-foreground text-xs">
                    {t("state.off")}
                  </span>
                ) : null}
                {added ? (
                  <span className="flex items-center gap-1 text-muted-foreground text-xs">
                    <CheckIcon className="size-3.5" />
                    {t("picker.inProcess")}
                  </span>
                ) : null}
                {pending === item.entityId ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : null}
                {added || pending === item.entityId ? null : (
                  <PlusIcon className="size-4 text-muted-foreground" />
                )}
              </button>
            )
          })}
        </div>

        <div className="border-t px-5 py-3">
          <Link
            className="inline-flex items-center gap-1.5 text-muted-foreground text-sm hover:text-foreground"
            href={kindListHref(workspaceId, kind)}
          >
            <ExternalLinkIcon className="size-4" />
            {t("picker.createNew")}: {t(`kinds.${kind}`)}
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  )
}
