"use client"

import type {
  ProcessItemKind,
  ProcessStage,
} from "@chatbotx.io/database/partials"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@chatbotx.io/ui/components/ui/alert-dialog"
import { Button, buttonVariants } from "@chatbotx.io/ui/components/ui/button"
import { cn } from "@chatbotx.io/ui/lib/utils"
import {
  ArrowLeftIcon,
  ChevronRightIcon,
  LinkIcon,
  Loader2Icon,
  PinIcon,
  PlusIcon,
  SettingsIcon,
  Trash2Icon,
  WorkflowIcon,
  XIcon,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { toast } from "sonner"
import { client } from "@/lib/orpc/orpc"
import { useProcess, useRefreshProcesses } from "../hooks/use-processes"
import { colorClassesOf, kindHref, kindIcons, stageIcons } from "../lib/kinds"
import type { ProcessDetailResource, ProcessEntryResource } from "../schemas"
import { ProcessDialog } from "./process-dialog"
import { ProcessItemPicker } from "./process-item-picker"

type Stage = ProcessDetailResource["stages"][number]

function EntryState({ entry }: { entry: ProcessEntryResource }) {
  const t = useTranslations("processes")
  if (entry.kind === "broadcast" && entry.detail) {
    return <span>{t(`broadcastStatus.${entry.detail}` as never)}</span>
  }
  return (
    <>
      {entry.state ? (
        <span className="flex items-center gap-1">
          <span
            className={cn(
              "size-1.5 rounded-full",
              entry.state === "on"
                ? "bg-emerald-500"
                : "bg-muted-foreground/40",
            )}
          />
          {t(`state.${entry.state}`)}
        </span>
      ) : null}
      {entry.kind === "inbox" && entry.detail ? (
        <span className="capitalize">{entry.detail}</span>
      ) : null}
    </>
  )
}

function EntryCard({
  workspaceId,
  entry,
  onRemove,
  onPin,
}: {
  workspaceId: string
  entry: ProcessEntryResource
  onRemove: () => void
  onPin: () => void
}) {
  const t = useTranslations("processes")
  const Icon = kindIcons[entry.kind]
  return (
    <div
      className={cn(
        "group relative flex items-center gap-3 rounded-lg border bg-background p-3 transition hover:border-foreground/20",
        !entry.attached && "border-dashed",
      )}
    >
      <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted">
        <Icon className="size-4 text-muted-foreground" />
      </div>
      <Link
        className="min-w-0 flex-1"
        href={kindHref(workspaceId, entry.kind, entry.entityId)}
      >
        <div className="truncate font-medium text-sm hover:underline">
          {entry.name}
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-muted-foreground text-xs">
          <span>{t(`kinds.${entry.kind}`)}</span>
          <EntryState entry={entry} />
          {entry.attached ? null : (
            <span className="flex items-center gap-1" title={t("linkedHint")}>
              <LinkIcon className="size-3" />
              {t("linked")}
            </span>
          )}
        </div>
      </Link>
      {entry.attached ? (
        <button
          aria-label={t("remove")}
          className="rounded-md p-1 text-muted-foreground opacity-0 transition hover:bg-muted hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
          onClick={onRemove}
          title={t("remove")}
          type="button"
        >
          <XIcon className="size-4" />
        </button>
      ) : (
        <button
          aria-label={t("pin")}
          className="rounded-md p-1 text-muted-foreground opacity-0 transition hover:bg-muted hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
          onClick={onPin}
          title={t("linkedHint")}
          type="button"
        >
          <PinIcon className="size-4" />
        </button>
      )}
    </div>
  )
}

function StageSection({
  workspaceId,
  stage,
  index,
  onAdd,
  onRemove,
  onPin,
}: {
  workspaceId: string
  stage: Stage
  index: number
  onAdd: (stage: ProcessStage, kind?: ProcessItemKind) => void
  onRemove: (entry: ProcessEntryResource) => void
  onPin: (entry: ProcessEntryResource) => void
}) {
  const t = useTranslations("processes")
  const Icon = stageIcons[stage.stage]
  return (
    <section
      className="scroll-mt-6 rounded-xl border bg-card"
      id={`step-${stage.stage}`}
    >
      <div className="flex flex-wrap items-start gap-3 border-b px-5 py-4">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted font-semibold text-sm">
          {index + 1}
        </div>
        <div className="min-w-0 flex-1">
          <h5 className="flex items-center gap-2 font-semibold">
            <Icon className="size-4 text-muted-foreground" />
            {t(`stages.${stage.stage}.title`)}
          </h5>
          <p className="text-muted-foreground text-sm">
            {t(`stages.${stage.stage}.hint`)}
          </p>
        </div>
        <Button
          onClick={() => onAdd(stage.stage)}
          size="sm"
          type="button"
          variant="outline"
        >
          <PlusIcon />
          {t("add")}
        </Button>
      </div>
      <div className="p-4">
        {stage.entries.length === 0 ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed px-4 py-5">
            <span className="mr-1 text-muted-foreground text-sm">
              {t("stepEmpty")}
            </span>
            {stage.kinds.map((kind) => {
              const KindIcon = kindIcons[kind]
              return (
                <Button
                  key={kind}
                  onClick={() => onAdd(stage.stage, kind)}
                  size="sm"
                  type="button"
                  variant="secondary"
                >
                  <KindIcon />
                  {t(`kinds.${kind}`)}
                </Button>
              )
            })}
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {stage.entries.map((entry) => (
              <EntryCard
                entry={entry}
                key={`${entry.kind}:${entry.entityId}`}
                onPin={() => onPin(entry)}
                onRemove={() => onRemove(entry)}
                workspaceId={workspaceId}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

export function ProcessView({
  workspaceId,
  processId,
}: {
  workspaceId: string
  processId: string
}) {
  const t = useTranslations("processes")
  const tCommon = useTranslations()
  const router = useRouter()
  const { process, isLoading, error, reload } = useProcess(
    workspaceId,
    processId,
  )
  const refreshList = useRefreshProcesses(workspaceId)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [picker, setPicker] = useState<{
    stage: ProcessStage
    kind?: ProcessItemKind
  } | null>(null)

  const afterChange = async () => {
    await Promise.all([reload(), refreshList()])
  }

  const attach = async (kind: ProcessItemKind, entityId: string) => {
    try {
      await client.processesAPI.attachProcessItemAPI({
        workspaceId,
        processId,
        kind,
        entityId,
      })
      toast.success(t("toast.added"))
      await afterChange()
    } catch {
      toast.error(t("toast.error"))
    }
  }

  const detach = async (entry: ProcessEntryResource) => {
    try {
      await client.processesAPI.detachProcessItemAPI({
        workspaceId,
        processId,
        kind: entry.kind,
        entityId: entry.entityId,
      })
      toast.success(t("toast.removed"))
      await afterChange()
    } catch {
      toast.error(t("toast.error"))
    }
  }

  const remove = async () => {
    setDeleting(true)
    try {
      await client.processesAPI.deleteProcessAPI({ workspaceId, processId })
      toast.success(t("toast.deleted"))
      await refreshList()
      router.push(`/space/${workspaceId}/processes`)
    } catch {
      toast.error(t("toast.error"))
      setDeleting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error || !process) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
        <p className="text-muted-foreground">{t("notFound")}</p>
        <Link
          className={buttonVariants({ variant: "outline" })}
          href={`/space/${workspaceId}/processes`}
        >
          {t("all")}
        </Link>
      </div>
    )
  }

  const colors = colorClassesOf(process.color)
  const attachedIds = new Set(
    process.stages.flatMap((stage) =>
      stage.entries
        .filter((entry) => entry.attached)
        .map((entry) => `${entry.kind}:${entry.entityId}`),
    ),
  )

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <Link
        className="inline-flex items-center gap-1 text-muted-foreground text-sm hover:text-foreground"
        href={`/space/${workspaceId}/processes`}
      >
        <ArrowLeftIcon className="size-4" />
        {t("all")}
      </Link>

      <div className="flex flex-wrap items-start gap-4">
        <div
          className={cn(
            "flex size-12 shrink-0 items-center justify-center rounded-xl",
            colors.soft,
          )}
        >
          <WorkflowIcon className={cn("size-6", colors.text)} />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <h4 className="font-bold text-2xl">{process.name}</h4>
          {process.description ? (
            <p className="max-w-3xl text-muted-foreground text-sm">
              {process.description}
            </p>
          ) : null}
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => setSettingsOpen(true)}
            type="button"
            variant="outline"
          >
            <SettingsIcon />
            {t("settings")}
          </Button>
          <Button
            aria-label={t("delete.action")}
            onClick={() => setDeleteOpen(true)}
            size="icon"
            title={t("delete.action")}
            type="button"
            variant="ghost"
          >
            <Trash2Icon />
          </Button>
        </div>
      </div>

      <nav className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {process.stages.map((stage, index) => {
          const Icon = stageIcons[stage.stage]
          return (
            <a
              className="relative flex items-center gap-3 rounded-xl border bg-card p-4 transition hover:border-foreground/20"
              href={`#step-${stage.stage}`}
              key={stage.stage}
            >
              <div
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-lg",
                  stage.entries.length > 0 ? colors.soft : "bg-muted",
                )}
              >
                <Icon
                  className={cn(
                    "size-5",
                    stage.entries.length > 0
                      ? colors.text
                      : "text-muted-foreground",
                  )}
                />
              </div>
              <div className="min-w-0">
                <div className="text-muted-foreground text-xs">{index + 1}</div>
                <div className="truncate font-medium text-sm">
                  {t(`stages.${stage.stage}.title`)}
                </div>
                <div className="text-muted-foreground text-xs">
                  {t("objects", { count: stage.entries.length })}
                </div>
              </div>
              {index < process.stages.length - 1 ? (
                <ChevronRightIcon className="absolute top-1/2 -right-3.5 z-10 hidden size-5 -translate-y-1/2 rounded-full border bg-background p-0.5 text-muted-foreground lg:block" />
              ) : null}
            </a>
          )
        })}
      </nav>

      <div className="space-y-4">
        {process.stages.map((stage, index) => (
          <StageSection
            index={index}
            key={stage.stage}
            onAdd={(stageKey, kind) => setPicker({ stage: stageKey, kind })}
            onPin={(entry) => attach(entry.kind, entry.entityId)}
            onRemove={detach}
            stage={stage}
            workspaceId={workspaceId}
          />
        ))}
      </div>

      <ProcessDialog
        onOpenChange={setSettingsOpen}
        onSaved={() => reload()}
        open={settingsOpen}
        process={process}
        workspaceId={workspaceId}
      />

      {picker ? (
        <ProcessItemPicker
          attachedIds={attachedIds}
          initialKind={picker.kind}
          onAttach={attach}
          onOpenChange={(open) => (open ? null : setPicker(null))}
          open
          stage={picker.stage}
          workspaceId={workspaceId}
        />
      ) : null}

      <AlertDialog onOpenChange={setDeleteOpen} open={deleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("delete.title", { name: process.name })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("delete.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tCommon("actions.cancel")}</AlertDialogCancel>
            <AlertDialogAction disabled={deleting} onClick={remove}>
              {deleting ? <Loader2Icon className="animate-spin" /> : null}
              {t("delete.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
