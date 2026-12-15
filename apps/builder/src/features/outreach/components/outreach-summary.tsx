"use client"

import { buttonVariants } from "@chatbotx.io/ui/components/ui/button"
import { cn } from "@chatbotx.io/ui/lib/utils"
import { CalendarIcon, ExternalLinkIcon, SendIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { client } from "@/lib/orpc/orpc"
import { useOutreach } from "../hooks/use-outreach"
import type { OutreachStateResource } from "../schemas"
import { StageMenu } from "./outreach-panel"

/** Telegram deep link: opens the chat with this person in the Telegram app. */
export const telegramChatHref = (telegramId: string) =>
  `tg://user?id=${encodeURIComponent(telegramId)}`

/**
 * The constant part of an outreach contact: who they are, where the
 * conversation stands and what comes next, in full text.
 */
export function OutreachSummary({
  workspaceId,
  contactId,
  state,
  className,
}: {
  workspaceId: string
  contactId: string
  state: OutreachStateResource
  className?: string
}) {
  const t = useTranslations("outreach")
  const { reload } = useOutreach(workspaceId, contactId)

  const setStage = async (
    field: "status" | "turn" | "nextDate",
    value: string,
  ) => {
    try {
      await client.outreachAPI.setOutreachStageAPI({
        workspaceId,
        contactId,
        field,
        value,
      })
      await reload()
    } catch {
      toast.error(t("toast.failed"))
    }
  }

  return (
    <section className={cn("space-y-3", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <StageMenu
          label={t("status")}
          onChange={(value) => setStage("status", value)}
          options={state.statusOptions}
          value={state.status}
        />
        <StageMenu
          label={t("turn")}
          onChange={(value) => setStage("turn", value)}
          options={state.turnOptions}
          value={state.turn}
        />
        <label className="inline-flex h-8 items-center gap-1.5 rounded-md border px-2 text-xs">
          <CalendarIcon className="size-3.5 text-muted-foreground" />
          <span className="text-muted-foreground">{t("nextDate")}</span>
          <input
            aria-label={t("nextDate")}
            className="bg-transparent text-xs outline-none"
            defaultValue={state.nextDate ?? ""}
            key={state.nextDate ?? "none"}
            onChange={(event) => setStage("nextDate", event.target.value)}
            type="date"
          />
        </label>
        <span className="flex-1" />
        {state.telegramId ? (
          <a
            className={buttonVariants({ size: "sm", variant: "outline" })}
            href={telegramChatHref(state.telegramId)}
          >
            <SendIcon />
            {t("openTelegram")}
          </a>
        ) : null}
        {state.notionUrl ? (
          <a
            className={buttonVariants({ size: "sm", variant: "ghost" })}
            href={state.notionUrl}
            rel="noreferrer"
            target="_blank"
          >
            <ExternalLinkIcon />
            Notion
          </a>
        ) : null}
      </div>
      {state.who ? <Row label={t("who")} text={state.who} /> : null}
      {state.nextStep ? (
        <Row label={t("nextStep")} text={state.nextStep} />
      ) : null}
    </section>
  )
}

function Row({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <p className="mb-0.5 font-medium text-muted-foreground text-xs">
        {label}
      </p>
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
        {text}
      </p>
    </div>
  )
}
