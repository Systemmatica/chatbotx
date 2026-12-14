"use client"

import { Button } from "@chatbotx.io/ui/components/ui/button"
import { cn } from "@chatbotx.io/ui/lib/utils"
import {
  ArrowRightIcon,
  ChevronRightIcon,
  Loader2Icon,
  PlusIcon,
  WorkflowIcon,
} from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { useEffect, useState } from "react"
import { useProcesses } from "../hooks/use-processes"
import { colorClassesOf, stageIcons } from "../lib/kinds"
import type { ProcessSummaryResource } from "../schemas"
import { ProcessDialog } from "./process-dialog"

function StageStrip({ process }: { process: ProcessSummaryResource }) {
  const t = useTranslations("processes")
  return (
    <div className="flex items-center gap-1">
      {process.stages.map((stage, index) => {
        const Icon = stageIcons[stage.stage]
        return (
          <div
            className="flex min-w-0 flex-1 items-center gap-1"
            key={stage.stage}
          >
            <div
              className={cn(
                "flex min-w-0 flex-1 items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs",
                stage.count === 0 && "border-dashed text-muted-foreground",
              )}
              title={t(`stages.${stage.stage}.title`)}
            >
              <Icon className="size-3.5 shrink-0" />
              <span className="truncate">
                {t(`stages.${stage.stage}.title`)}
              </span>
              <span className="ml-auto font-semibold tabular-nums">
                {stage.count}
              </span>
            </div>
            {index < process.stages.length - 1 ? (
              <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground/60" />
            ) : null}
          </div>
        )
      })}
    </div>
  )
}

export function ProcessesView({ workspaceId }: { workspaceId: string }) {
  const t = useTranslations("processes")
  const router = useRouter()
  const searchParams = useSearchParams()
  const { processes, isLoading } = useProcesses(workspaceId)
  const [dialogOpen, setDialogOpen] = useState(false)

  // The sidebar's "New process" links here with ?new=1.
  useEffect(() => {
    if (searchParams.get("new") === "1") {
      setDialogOpen(true)
      router.replace(`/space/${workspaceId}/processes`)
    }
  }, [searchParams, router, workspaceId])

  const openProcess = (processId: string) =>
    router.push(`/space/${workspaceId}/processes/${processId}`)

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h4 className="font-bold text-2xl">{t("title")}</h4>
          <p className="max-w-2xl text-muted-foreground text-sm">
            {t("description")}
          </p>
        </div>
        <Button onClick={() => setDialogOpen(true)} type="button">
          <PlusIcon />
          {t("create")}
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : null}

      {!isLoading && processes.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted">
            <WorkflowIcon className="size-6 text-muted-foreground" />
          </div>
          <h5 className="font-semibold text-lg">{t("empty.title")}</h5>
          <p className="max-w-md text-muted-foreground text-sm">
            {t("empty.description")}
          </p>
          <Button onClick={() => setDialogOpen(true)} type="button">
            <PlusIcon />
            {t("create")}
          </Button>
        </div>
      ) : null}

      {processes.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {processes.map((process) => {
            const colors = colorClassesOf(process.color)
            return (
              <Link
                className="group flex flex-col gap-4 rounded-xl border bg-card p-5 transition hover:border-foreground/20 hover:shadow-sm"
                href={`/space/${workspaceId}/processes/${process.id}`}
                key={process.id}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-lg",
                      colors.soft,
                    )}
                  >
                    <WorkflowIcon className={cn("size-5", colors.text)} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-base">
                      {process.name}
                    </div>
                    <div className="text-muted-foreground text-xs">
                      {t("objects", { count: process.total })}
                    </div>
                  </div>
                  <ArrowRightIcon className="size-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground" />
                </div>
                {process.description ? (
                  <p className="line-clamp-2 text-muted-foreground text-sm">
                    {process.description}
                  </p>
                ) : null}
                <StageStrip process={process} />
              </Link>
            )
          })}
          <button
            className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed text-muted-foreground transition hover:border-foreground/30 hover:text-foreground"
            onClick={() => setDialogOpen(true)}
            type="button"
          >
            <PlusIcon className="size-5" />
            <span className="font-medium text-sm">{t("create")}</span>
          </button>
        </div>
      ) : null}

      <ProcessDialog
        onOpenChange={setDialogOpen}
        onSaved={openProcess}
        open={dialogOpen}
        workspaceId={workspaceId}
      />
    </div>
  )
}
