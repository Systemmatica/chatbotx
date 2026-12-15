"use client"

import { cn } from "@chatbotx.io/ui/lib/utils"
import { AlertTriangleIcon, CheckIcon, ClockIcon } from "lucide-react"
import Link from "next/link"
import { useFormatter, useTranslations } from "next-intl"
import useSWR from "swr"
import { client } from "@/lib/orpc/orpc"
import type { OutreachSummaryResource } from "../schemas"
import { ViewSwitch } from "./view-switch"

const REFRESH_MS = 60_000
const FUNNEL_KEYS = ["contacted", "replied", "agreed"] as const

/** Funnel by week, people per status, and what went out lately. */
export function OutreachSummaryView({ workspaceId }: { workspaceId: string }) {
  const t = useTranslations("outreach.summary")
  const { data, isLoading } = useSWR(
    ["outreach-summary", workspaceId],
    async () =>
      (await client.outreachAPI.outreachSummaryAPI({ workspaceId })).data,
    { refreshInterval: REFRESH_MS },
  )
  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h4 className="font-semibold text-lg">{t("title")}</h4>
        <ViewSwitch active="summary" workspaceId={workspaceId} />
      </div>
      {!(isLoading || data) && (
        <p className="text-muted-foreground text-sm">{t("empty")}</p>
      )}
      {data && (
        <>
          <Statuses statuses={data.statuses} />
          <Weeks weeks={data.weeks} />
          <Journal journal={data.journal} workspaceId={workspaceId} />
        </>
      )}
    </div>
  )
}

function Statuses({
  statuses,
}: {
  statuses: OutreachSummaryResource["statuses"]
}) {
  const t = useTranslations("outreach.summary")
  return (
    <section className="flex flex-col gap-2">
      <h5 className="font-medium text-muted-foreground text-sm">
        {t("byStatus")}
      </h5>
      <div className="flex flex-wrap gap-2">
        {statuses.map((status) => (
          <div
            className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2"
            key={status.name}
          >
            {/* stage colors are stored as hex, like the kanban columns */}
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{
                backgroundColor: status.color ?? "var(--muted-foreground)",
              }}
            />
            <span className="font-semibold text-xl tabular-nums">
              {status.count}
            </span>
            <span className="text-sm">{status.name}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

function Weeks({ weeks }: { weeks: OutreachSummaryResource["weeks"] }) {
  const t = useTranslations("outreach.summary")
  const format = useFormatter()
  const max = Math.max(1, ...weeks.map((week) => week.contacted))
  return (
    <section className="flex flex-col gap-2">
      <h5 className="font-medium text-muted-foreground text-sm">
        {t("byWeek")}
      </h5>
      <table className="w-full max-w-3xl text-sm">
        <thead>
          <tr className="text-left text-muted-foreground">
            <th className="py-1 pe-3 font-normal">{t("week")}</th>
            {FUNNEL_KEYS.map((key) => (
              <th className="py-1 pe-3 font-normal" key={key}>
                {t(key)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr className="border-t" key={week.week}>
              <td className="whitespace-nowrap py-1.5 pe-3">
                {format.dateTime(new Date(week.week), {
                  day: "numeric",
                  month: "short",
                })}
              </td>
              {FUNNEL_KEYS.map((key) => (
                <td className="w-1/4 py-1.5 pe-3" key={key}>
                  <div className="flex items-center gap-2">
                    <span className="w-6 text-right tabular-nums">
                      {week[key]}
                    </span>
                    <div
                      className="h-2 rounded-full bg-primary/70"
                      style={{ width: `${(week[key] / max) * 100}%` }}
                    />
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

const STATE_ICON = {
  sent: CheckIcon,
  pending: ClockIcon,
  failed: AlertTriangleIcon,
} as const

function Journal({
  journal,
  workspaceId,
}: {
  journal: OutreachSummaryResource["journal"]
  workspaceId: string
}) {
  const t = useTranslations("outreach.summary")
  const format = useFormatter()
  return (
    <section className="flex flex-col gap-2">
      <h5 className="font-medium text-muted-foreground text-sm">
        {t("journal")}
      </h5>
      {journal.length === 0 && (
        <p className="text-muted-foreground text-sm">{t("journalEmpty")}</p>
      )}
      <ul className="flex max-w-3xl flex-col divide-y rounded-lg border">
        {journal.map((entry) => {
          const Icon = STATE_ICON[entry.state]
          return (
            <li className="flex gap-3 px-3 py-2 text-sm" key={entry.messageId}>
              <Icon
                aria-label={t(`state.${entry.state}`)}
                className={cn(
                  "mt-0.5 size-4 shrink-0",
                  entry.state === "failed"
                    ? "text-destructive"
                    : "text-muted-foreground",
                )}
              />
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-baseline gap-2">
                  <Link
                    className="truncate font-medium hover:underline"
                    href={`/space/${workspaceId}/inbox?conversationId=${entry.conversationId}`}
                  >
                    {entry.contactName || t("noName")}
                  </Link>
                  <span className="shrink-0 text-muted-foreground text-xs">
                    {format.dateTime(entry.createdAt, {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="line-clamp-2 text-muted-foreground">
                  {entry.text}
                </p>
                {entry.error && (
                  <p className="text-destructive text-xs">{entry.error}</p>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
