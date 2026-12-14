"use client"

import { processColors } from "@chatbotx.io/database/partials"
import { Button } from "@chatbotx.io/ui/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@chatbotx.io/ui/components/ui/dialog"
import { Input } from "@chatbotx.io/ui/components/ui/input"
import { Label } from "@chatbotx.io/ui/components/ui/label"
import { Textarea } from "@chatbotx.io/ui/components/ui/textarea"
import { cn } from "@chatbotx.io/ui/lib/utils"
import { CheckIcon, Loader2Icon } from "lucide-react"
import { useTranslations } from "next-intl"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { client } from "@/lib/orpc/orpc"
import { useRefreshProcesses } from "../hooks/use-processes"
import { processColorClasses } from "../lib/kinds"

type ProcessDialogProps = {
  workspaceId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Editing an existing process; omitted to create one. */
  process?: {
    id: string
    name: string
    description: string | null
    color: string
  }
  onSaved?: (processId: string) => void
}

export function ProcessDialog({
  workspaceId,
  open,
  onOpenChange,
  process,
  onSaved,
}: ProcessDialogProps) {
  const t = useTranslations("processes")
  const refresh = useRefreshProcesses(workspaceId)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [color, setColor] = useState<string>("blue")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setName(process?.name ?? "")
      setDescription(process?.description ?? "")
      setColor(process?.color ?? "blue")
    }
  }, [open, process])

  const save = async () => {
    if (!name.trim()) {
      return
    }
    setSaving(true)
    try {
      const payload = {
        workspaceId,
        name,
        description: description || null,
        color: color as (typeof processColors.options)[number],
      }
      let id = process?.id
      if (id) {
        await client.processesAPI.updateProcessAPI({
          ...payload,
          processId: id,
        })
        toast.success(t("toast.saved"))
      } else {
        id = (await client.processesAPI.createProcessAPI(payload)).id
        toast.success(t("toast.created"))
      }
      await refresh()
      onOpenChange(false)
      onSaved?.(id)
    } catch {
      toast.error(t("toast.error"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {process ? t("dialog.editTitle") : t("dialog.createTitle")}
          </DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            save()
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="process-name">{t("dialog.name")}</Label>
            <Input
              autoFocus
              id="process-name"
              maxLength={120}
              onChange={(event) => setName(event.target.value)}
              placeholder={t("dialog.namePlaceholder")}
              value={name}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="process-description">
              {t("dialog.description")}
            </Label>
            <Textarea
              id="process-description"
              maxLength={1000}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={t("dialog.descriptionPlaceholder")}
              rows={3}
              value={description}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("dialog.color")}</Label>
            <div className="flex gap-2">
              {processColors.options.map((option) => (
                <button
                  aria-label={option}
                  aria-pressed={color === option}
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full text-white transition",
                    processColorClasses[option].dot,
                    color === option
                      ? "ring-2 ring-offset-2 ring-offset-background" +
                          processColorClasses[option].ring
                      : "opacity-70 hover:opacity-100",
                  )}
                  key={option}
                  onClick={() => setColor(option)}
                  type="button"
                >
                  {color === option ? <CheckIcon className="size-4" /> : null}
                </button>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button disabled={saving || !name.trim()} type="submit">
              {saving ? <Loader2Icon className="animate-spin" /> : null}
              {process ? t("dialog.save") : t("dialog.create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
