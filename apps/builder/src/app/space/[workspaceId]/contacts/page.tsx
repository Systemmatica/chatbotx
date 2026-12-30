import { contactViewService } from "@chatbotx.io/business"
import { buttonVariants } from "@chatbotx.io/ui/components/ui/button"
import { getIdFromParams } from "@chatbotx.io/utils"
import { CloudUploadIcon } from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { canUseContactSync } from "@/features/contact-sync/lib/access"
import { ContactsTable } from "@/features/contacts/contacts-table"
import { CreateContactDialog } from "@/features/contacts/create-contact-dialog"
import { ViewSwitch } from "@/features/outreach/components/view-switch"
import { requireContactsAccess } from "@/lib/auth/require-workspace-permission"

export default async function ContactsPage(props: {
  params: Promise<{ workspaceId: string }>
}) {
  const workspaceId = getIdFromParams(await props.params, "workspaceId")
  if (!workspaceId) {
    return notFound()
  }
  const contactPermissionScope = await requireContactsAccess(workspaceId)
  const t = await getTranslations()
  const views = await contactViewService.list({ workspaceId })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h4 className="font-bold text-xl">{t("contacts.title")}</h4>
          <ViewSwitch active="table" workspaceId={workspaceId} />
        </div>
        <div className="flex items-center gap-2">
          <Link
            className={buttonVariants({ variant: "outline" })}
            href={`/space/${workspaceId}/contacts/import`}
          >
            <CloudUploadIcon />
            {t("actions.import")}
          </Link>
          <CreateContactDialog
            canViewEmailAndPhone={contactPermissionScope.canViewEmailAndPhone}
            workspaceId={workspaceId}
          />
        </div>
      </div>

      <ContactsTable
        canManageViews={!contactPermissionScope.restrictToAssignedUserId}
        canViewEmailAndPhone={contactPermissionScope.canViewEmailAndPhone}
        initialViews={views}
        key={workspaceId}
        showContactSync={await canUseContactSync(workspaceId)}
        workspaceId={workspaceId}
      />
    </div>
  )
}
