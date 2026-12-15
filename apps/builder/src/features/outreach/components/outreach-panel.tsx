"use client"

import { Button } from "@chatbotx.io/ui/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@chatbotx.io/ui/components/ui/dropdown-menu"
import { Textarea } from "@chatbotx.io/ui/components/ui/textarea"
import { cn } from "@chatbotx.io/ui/lib/utils"
import {
  AlertTriangleIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ClockIcon,
  ExternalLinkIcon,
  MessageSquareTextIcon,
  PencilIcon,
  SendIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react"
import { useFormatter, useTranslations } from "next-intl"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { client } from "@/lib/orpc/orpc"
import { useOutreach } from "../hooks/use-outreach"
import type { OutreachStateResource } from "../schemas"
import { StageChip } from "./board-badges"

type Mode = "view" | "edit" | "comment"
type StageField = "status" | "turn"

const SEND_WAITING = "Ждёт отправки"
const COLLAPSE_KEY = "outreach-panel:collapsed"

export function StageMenu({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string | null
  options: OutreachStateResource["statusOptions"]
  onChange: (value: string) => void
}) {
  const current = options.find((option) => option.name === value)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            aria-label={label}
            className="inline-flex items-center gap-0.5 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
            type="button"
          />
        }
      >
        <StageChip
          color={current?.color ?? null}
          name={value || "…"}
          title={label}
        />
        <ChevronDownIcon className="size-3 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {options.map((option) => (
          <DropdownMenuItem
            key={option.name}
            onClick={() => onChange(option.name)}
          >
            <StageChip color={option.color} name={option.name} />
            {option.name === value ? (
              <CheckIcon className="ms-auto size-4" />
            ) : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * Proposed reply for an outreach conversation, above the message input.
 * «Отправить» queues the text; the sync script sends it from Petr's
 * Telegram within a minute or two. «Комментарий» goes to the assistant.
 */
export function OutreachPanel({
  workspaceId,
  contactId,
  variant = "chat",
  className,
}: {
  workspaceId: string
  contactId: string | null | undefined
  /** `card`: a standalone block in the contact card (status shown elsewhere). */
  variant?: "chat" | "card"
  className?: string
}) {
  const t = useTranslations("outreach")
  const format = useFormatter()
  const { state, reload } = useOutreach(workspaceId, contactId ?? null)
  const [mode, setMode] = useState<Mode>("view")
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1")
  }, [])

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset per chat
  useEffect(() => {
    setMode("view")
    setText("")
  }, [contactId])

  if (!(contactId && state)) {
    return null
  }

  const isCard = variant === "card"
  const run = async (
    action: () => Promise<unknown>,
    success: string,
    after?: () => void,
  ) => {
    setBusy(true)
    try {
      await action()
      toast.success(success)
      after?.()
      await reload()
    } catch {
      toast.error(t("toast.failed"))
    } finally {
      setBusy(false)
    }
  }

  const ids = { workspaceId, contactId }
  const send = (body: string, when: SendWhen = "now") =>
    run(
      () =>
        client.outreachAPI.sendOutreachAPI({
          ...ids,
          text: body,
          when: when === "tomorrow" || when === "hour" ? "at" : when,
          at: sendMomentOf(when),
        }),
      when === "now" ? t("toast.queued") : t("toast.scheduled"),
      () => setMode("view"),
    )
  const setStage = (field: StageField | "nextStep", value: string) =>
    run(
      () => client.outreachAPI.setOutreachStageAPI({ ...ids, field, value }),
      t("toast.saved"),
    )

  const toggle = () => {
    const next = !collapsed
    setCollapsed(next)
    localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0")
  }

  const waiting = state.sendState === SEND_WAITING
  const failed = state.sendState?.startsWith("Не отправлено")
  const sent = state.sendState?.startsWith("Отправлено")
  const comments = (state.comment ?? "").split("\n").filter(Boolean)

  return (
    <section
      aria-label={t("title")}
      className={cn(
        "rounded-xl border bg-card shadow-xs",
        isCard
          ? "border-violet-200 bg-violet-50/40 dark:border-violet-900 dark:bg-violet-950/20"
          : "mx-3 mb-2",
        className,
      )}
    >
      {isCard ? (
        <header className="flex items-center gap-1.5 px-3 pt-2.5 font-semibold text-sm">
          <SparklesIcon className="size-4 text-violet-500" />
          {t("nextMessage")}
        </header>
      ) : null}
      <header
        className={cn(
          "flex flex-wrap items-center gap-2 px-3 py-2",
          isCard && "hidden",
        )}
      >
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
        {state.nextStep ? (
          <span
            className="min-w-0 flex-1 truncate text-muted-foreground text-xs"
            title={state.nextStep}
          >
            {state.nextStep}
          </span>
        ) : (
          <span className="flex-1" />
        )}
        {state.notionUrl ? (
          <a
            aria-label={t("notion")}
            className="text-muted-foreground hover:text-foreground"
            href={state.notionUrl}
            rel="noreferrer"
            target="_blank"
            title={t("notion")}
          >
            <ExternalLinkIcon className="size-4" />
          </a>
        ) : null}
        <button
          aria-expanded={!collapsed}
          aria-label={collapsed ? t("expand") : t("collapse")}
          className="text-muted-foreground hover:text-foreground"
          onClick={toggle}
          type="button"
        >
          {collapsed ? (
            <ChevronUpIcon className="size-4" />
          ) : (
            <ChevronDownIcon className="size-4" />
          )}
        </button>
      </header>

      {collapsed && !isCard ? null : (
        <div className={cn("space-y-2 px-3 py-2.5", !isCard && "border-t")}>
          {waiting ? (
            <div className="flex items-start gap-2 rounded-lg bg-blue-50 p-2.5 text-blue-900 text-sm dark:bg-blue-950/40 dark:text-blue-100">
              <ClockIcon className="mt-0.5 size-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {state.sendAt && new Date(state.sendAt) > new Date()
                    ? t("scheduledFor", {
                        at: format.dateTime(new Date(state.sendAt), {
                          day: "numeric",
                          month: "long",
                          hour: "2-digit",
                          minute: "2-digit",
                        }),
                      })
                    : t("waiting")}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-xs opacity-80">
                  {state.outbox}
                </p>
              </div>
              <Button
                disabled={busy}
                onClick={() =>
                  run(
                    () => client.outreachAPI.cancelOutreachSendAPI(ids),
                    t("toast.cancelled"),
                  )
                }
                size="sm"
                variant="ghost"
              >
                {t("cancel")}
              </Button>
            </div>
          ) : null}

          {failed ? (
            <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-2.5 text-amber-900 text-sm dark:bg-amber-950/40 dark:text-amber-100">
              <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
              <p>{state.sendState}</p>
            </div>
          ) : null}

          {sent && !state.draft ? (
            <p className="flex items-center gap-1.5 text-muted-foreground text-xs">
              <CheckIcon className="size-3.5" />
              {state.sendState}
            </p>
          ) : null}

          {state.draft && !waiting && mode !== "edit" ? (
            <div>
              {isCard ? null : (
                <p className="mb-1 flex items-center gap-1.5 font-medium text-muted-foreground text-xs">
                  <SparklesIcon className="size-3.5 text-violet-500" />
                  {t("draft")}
                </p>
              )}
              {state.draftStale ? (
                <p className="mb-1.5 flex items-center gap-1.5 text-amber-700 text-xs dark:text-amber-300">
                  <AlertTriangleIcon className="size-3.5" />
                  {t("stale")}
                </p>
              ) : null}
              <p
                className={cn(
                  "overflow-y-auto whitespace-pre-wrap rounded-lg p-2.5 text-sm",
                  isCard ? "max-h-72 bg-background" : "max-h-40 bg-muted/60",
                )}
              >
                {state.draft}
              </p>
            </div>
          ) : null}

          {!(state.draft || waiting) && mode === "view" ? (
            <p className="text-muted-foreground text-sm">{t("noDraft")}</p>
          ) : null}

          {mode === "edit" ? (
            <Textarea
              autoFocus
              className="min-h-28 text-sm"
              onChange={(event) => setText(event.target.value)}
              value={text}
            />
          ) : null}

          {mode === "comment" ? (
            <div className="space-y-1.5">
              <Textarea
                autoFocus
                className="min-h-20 text-sm"
                onChange={(event) => setText(event.target.value)}
                placeholder={t("commentPlaceholder")}
                value={text}
              />
              <p className="text-muted-foreground text-xs">
                {t("commentHint")}
              </p>
            </div>
          ) : null}

          {comments.length > 0 && mode !== "edit" ? (
            <details className="text-xs">
              <summary className="cursor-pointer text-muted-foreground">
                {t("comments", { count: comments.length })}
              </summary>
              <ul className="mt-1 space-y-0.5 text-muted-foreground">
                {comments.map((line, index) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: plain lines
                  <li key={index}>{line}</li>
                ))}
              </ul>
            </details>
          ) : null}

          <div
            className={cn(
              "flex flex-wrap items-center gap-1.5",
              waiting && "hidden",
            )}
          >
            {mode === "view" && state.draft ? (
              <>
                <div className="flex">
                  <Button
                    className="rounded-e-none"
                    disabled={busy}
                    onClick={() => send(state.draft as string)}
                    size="sm"
                  >
                    <SendIcon />
                    {t("send")}
                  </Button>
                  <SendLaterMenu
                    disabled={busy}
                    onPick={(when) => send(state.draft as string, when)}
                  />
                </div>
                <Button
                  disabled={busy}
                  onClick={() => {
                    setText(state.draft ?? "")
                    setMode("edit")
                  }}
                  size="sm"
                  variant="outline"
                >
                  <PencilIcon />
                  {t("edit")}
                </Button>
              </>
            ) : null}
            {mode === "edit" ? (
              <>
                <div className="flex">
                  <Button
                    className="rounded-e-none"
                    disabled={busy || !text.trim()}
                    onClick={() => send(text)}
                    size="sm"
                  >
                    <SendIcon />
                    {t("sendEdited")}
                  </Button>
                  <SendLaterMenu
                    disabled={busy || !text.trim()}
                    onPick={(when) => send(text, when)}
                  />
                </div>
                <Button
                  disabled={busy}
                  onClick={() => setMode("view")}
                  size="sm"
                  variant="ghost"
                >
                  {t("cancel")}
                </Button>
              </>
            ) : null}
            {mode === "view" ? (
              <Button
                disabled={busy}
                onClick={() => {
                  setText("")
                  setMode("comment")
                }}
                size="sm"
                variant="outline"
              >
                <MessageSquareTextIcon />
                {t("comment")}
              </Button>
            ) : null}
            {mode === "comment" ? (
              <>
                <Button
                  disabled={busy || !text.trim()}
                  onClick={() =>
                    run(
                      () =>
                        client.outreachAPI.commentOutreachAPI({ ...ids, text }),
                      t("toast.commented"),
                      () => setMode("view"),
                    )
                  }
                  size="sm"
                >
                  {t("commentSubmit")}
                </Button>
                <Button
                  disabled={busy}
                  onClick={() => setMode("view")}
                  size="sm"
                  variant="ghost"
                >
                  {t("cancel")}
                </Button>
              </>
            ) : null}
            {mode === "view" && state.draft ? (
              <Button
                className="ms-auto"
                disabled={busy}
                onClick={() =>
                  run(
                    () => client.outreachAPI.dismissOutreachDraftAPI(ids),
                    t("toast.dismissed"),
                  )
                }
                size="sm"
                title={t("dismiss")}
                variant="ghost"
              >
                <XIcon />
              </Button>
            ) : null}
          </div>
        </div>
      )}
    </section>
  )
}

type SendWhen = "now" | "workHours" | "hour" | "tomorrow"

const HOUR_MS = 60 * 60 * 1000
const TOMORROW_HOUR = 10

const sendMomentOf = (when: SendWhen): Date | undefined => {
  if (when === "hour") {
    return new Date(Date.now() + HOUR_MS)
  }
  if (when === "tomorrow") {
    const at = new Date()
    at.setDate(at.getDate() + 1)
    at.setHours(TOMORROW_HOUR, 0, 0, 0)
    return at
  }
  return
}

/** «Send later» choices next to the send button. */
function SendLaterMenu(props: {
  disabled: boolean
  onPick: (when: SendWhen) => void
}) {
  const t = useTranslations("outreach.later")
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={t("label")}
            className="rounded-s-none border-s border-s-primary-foreground/20 px-1.5"
            disabled={props.disabled}
            size="sm"
          />
        }
      >
        <ChevronDownIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem onClick={() => props.onPick("workHours")}>
          {t("workHours")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => props.onPick("hour")}>
          {t("hour")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => props.onPick("tomorrow")}>
          {t("tomorrow")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
