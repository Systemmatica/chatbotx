import { getIdFromParams } from "@chatbotx.io/utils"
import { Loader2Icon } from "lucide-react"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { FullBleed } from "@/components/full-bleed"
import { InboxScreen } from "@/features/chat/inbox-screen"
import { contactFilterCriteriaSchema } from "@/features/contact-filter/schema"
import { requireContactsAccess } from "@/lib/auth/require-workspace-permission"

type InboxPageProps = {
  params: Promise<{ workspaceId: string }>
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

/** `?contactFilter=<json>` presets the conversation filter. */
const parseContactFilter = (raw: string | string[] | undefined) => {
  if (typeof raw !== "string") {
    return
  }
  try {
    const parsed = contactFilterCriteriaSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : undefined
  } catch {
    return
  }
}

export default async function InboxPage({
  params,
  searchParams,
}: InboxPageProps) {
  const workspaceId = getIdFromParams(await params, "workspaceId")
  if (!workspaceId) {
    return notFound()
  }

  await requireContactsAccess(workspaceId)

  const query = (await searchParams) ?? {}

  return (
    <FullBleed>
      <Suspense
        fallback={
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <Loader2Icon className="animate-spin" />
          </div>
        }
      >
        <InboxScreen
          contactFilter={parseContactFilter(query.contactFilter)}
          query={query}
          workspaceId={workspaceId}
        />
      </Suspense>
    </FullBleed>
  )
}
