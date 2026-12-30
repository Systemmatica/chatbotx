"use client"

import type {
  AdvertisingNetwork,
  HiddenFeature,
  WorkspaceMemberPermissions,
} from "@chatbotx.io/database/partials"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "@chatbotx.io/ui/components/ui/sidebar"
import {
  AtomIcon,
  BrainIcon,
  ChartPieIcon,
  ChevronsRight,
  CircleIcon,
  CrosshairIcon,
  EllipsisIcon,
  LayoutGridIcon,
  LightbulbIcon,
  type LucideIcon,
  MagnetIcon,
  MegaphoneIcon,
  MessageCircleMoreIcon,
  NewspaperIcon,
  PhoneCallIcon,
  PlusIcon,
  RadioIcon,
  SlidersHorizontalIcon,
  SquareKanbanIcon,
  StarIcon,
  WebhookIcon,
  WorkflowIcon,
  WrenchIcon,
} from "lucide-react"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import type { ComponentProps } from "react"
import { BrandIcon } from "@/components/brand-icon"
import { NavHelp } from "@/components/nav-help"
import { NavMain } from "@/components/nav-main"
import { NavUsage, type QuotaSummary } from "@/components/nav-usage"
import { NavUser } from "@/components/nav-user"
import { SidebarSectionMenu } from "@/components/sidebar-section-menu"
import { SidebarToggleButton } from "@/components/sidebar-toggle-button"
import { WorkspaceSwitcher } from "@/components/workspace-switcher"
import { buildAdsMenu } from "@/features/ads/lib/ads-menu"
import { usePinnedFlows } from "@/features/flows/hooks/use-pinned-flows"
import { useProcesses } from "@/features/processes/hooks/use-processes"
import { colorClassesOf } from "@/features/processes/lib/kinds"
import { SidebarSearchTrigger } from "@/features/workspace-search/components/search-trigger"
import type { WorkspaceResource } from "@/features/workspaces/schema/resource"
import { authClient } from "@/lib/auth/auth-client"
import {
  hasContactsAccess,
  hasConversionsReadAccess,
  hasWorkspacePermission,
  PERMISSION_NAV,
  type WorkspacePermissionKey,
} from "@/lib/auth/permission-routes"

type SidebarNavItem = {
  group: "people" | "builder" | "settings"
  id: string
  title: string
  url: string
  icon: LucideIcon
  alsoActive?: string[]
  /** A short tag after the title, e.g. "Beta" for a section still in progress. */
  badge?: string
  /** Highlights the item on routes its `url` does not prefix (a section menu's pages). */
  isActive?: boolean
} & (
  | {
      permission: WorkspacePermissionKey
      /** An extra visibility rule beyond the permission check below, computed once in the workspace layout via `resolveWorkspaceRealtimeGates`. */
      visible?: boolean
    }
  // An item whose rule is not a plain permission flag has only `visible`.
  | { permission?: undefined; visible: boolean }
)

const SETTINGS_GENERAL_URL_SEGMENT = "/settings/general"

/** How many processes the sidebar lists before "N more". */
const SIDEBAR_PROCESSES_LIMIT = 8

export function AppSidebar({
  adsNetworksWithConnection,
  workspaceId,
  allWorkspaces,
  callHistoryNavVisible,
  canAccessManage,
  hiddenFeatures,
  isSuperAdmin,
  permissions,
  quota,
  scheduledForDeletion = false,
  envHiddenFeatures = [],
  staffNotificationsAvailable = false,
  ...props
}: ComponentProps<typeof Sidebar> & {
  /** Hidden ad networks the workspace still holds a connection of: their management pages stay in the Ads menu. */
  adsNetworksWithConnection: ReadonlySet<AdvertisingNetwork>
  workspaceId: string
  allWorkspaces: WorkspaceResource[]
  /** Gates the Calls nav item: call-history permission AND a connected
   * call-capable channel. */
  callHistoryNavVisible: boolean
  canAccessManage?: boolean
  /** Feature keys the tenant's white-label policy hides (section menus follow). */
  hiddenFeatures: ReadonlySet<HiddenFeature>
  isSuperAdmin?: boolean
  // Runtime may be a partial object (the jsonb column defaults to `{}`);
  // `hasWorkspacePermission` fails closed on any missing flag.
  permissions: WorkspaceMemberPermissions
  quota: QuotaSummary
  scheduledForDeletion?: boolean
  /** Feature ids this instance hides (`HIDDEN_FEATURES`). */
  envHiddenFeatures?: string[]
  staffNotificationsAvailable?: boolean
}) {
  const t = useTranslations()
  const { data: session } = authClient.useSession()
  const canSeeFlows =
    !(scheduledForDeletion || envHiddenFeatures.includes("flows")) &&
    hasWorkspacePermission(permissions, PERMISSION_NAV.flows)
  const { pinnedFlows } = usePinnedFlows(workspaceId, canSeeFlows)
  const { processes } = useProcesses(workspaceId, canSeeFlows)
  const pathname = usePathname()

  const adsMenu = buildAdsMenu(
    workspaceId,
    permissions,
    hiddenFeatures,
    adsNetworksWithConnection,
  )
  const sectionMenus = [
    {
      routePrefix: adsMenu.routePrefix,
      title: t("ads.title"),
      backLabel: t("ads.nav.backToMainMenu"),
      groups: adsMenu.groups.map((group) => ({
        label: group.labelKey ? t(group.labelKey) : undefined,
        items: group.items.map((item) => ({
          title: t(item.labelKey),
          url: item.url,
          icon: item.icon,
          badge: item.soon ? t("ads.nav.soon") : undefined,
        })),
      })),
    },
  ].filter((menu) => menu.groups.length > 0)

  const data = {
    user: {
      name: session?.user.name ?? "",
      email: session?.user.email ?? "",
      avatar: session?.user.image ?? "",
    },
    navMain: [
      {
        group: "people",
        id: "dashboard",
        title: t("fields.analytics.label"),
        url: `/space/${workspaceId}/dashboard`,
        icon: ChartPieIcon,
        permission: PERMISSION_NAV.dashboard,
      },
      {
        group: "people",
        id: "inbox",
        title: t("outreach.views.chats"),
        url: `/space/${workspaceId}/inbox`,
        icon: MessageCircleMoreIcon,
        permission: PERMISSION_NAV.contacts,
        // Chats, Kanban, the contacts table and the summary are one place with a switch.
        alsoActive: [
          `/space/${workspaceId}/kanban`,
          `/space/${workspaceId}/contacts`,
          `/space/${workspaceId}/outreach`,
        ],
      },
      {
        group: "people",
        id: "pipelines",
        title: t("fields.pipelines.label"),
        url: `/space/${workspaceId}/pipelines`,
        icon: SquareKanbanIcon,
        permission: PERMISSION_NAV.pipelines,
      },
      {
        group: "builder",
        id: "flows",
        title: t("fields.flows.label"),
        url: `/space/${workspaceId}/flows`,
        icon: WorkflowIcon,
        permission: PERMISSION_NAV.flows,
      },
      {
        group: "builder",
        id: "lead-magnets",
        title: t("leadMagnets.title"),
        url: `/space/${workspaceId}/lead-magnets`,
        icon: MagnetIcon,
        permission: PERMISSION_NAV.contacts,
      },
      {
        group: "builder",
        id: "ai-agents",
        title: t("aiAgent.title"),
        url: `/space/${workspaceId}/ai-agents`,
        icon: BrainIcon,
        permission: PERMISSION_NAV.flows,
      },
      {
        group: "people",
        id: "calls",
        title: t("whatsapp.calls.page.title"),
        url: `/space/${workspaceId}/calls`,
        icon: PhoneCallIcon,
        permission: PERMISSION_NAV.contacts,
        visible: callHistoryNavVisible,
      },
      {
        group: "builder",
        id: "conversions",
        // Brand label: the same word in every language.
        title: t("conversions.title"),
        url: `/space/${workspaceId}/conversions`,
        icon: CrosshairIcon,
        visible: hasConversionsReadAccess(permissions),
      },
      {
        group: "builder",
        id: "ads",
        title: t("ads.title"),
        // The section's first visible page.
        url: adsMenu.firstUrl ?? "",
        icon: MegaphoneIcon,
        badge: t("fields.beta"),
        isActive: pathname.startsWith(adsMenu.routePrefix),
        visible: adsMenu.firstUrl !== undefined,
      },
      {
        group: "builder",
        id: "keywords",
        title: t("keywords.title"),
        url: `/space/${workspaceId}/automated-responses`,
        icon: AtomIcon,
        permission: "superAdmin",
      },
      {
        group: "builder",
        id: "broadcasts",
        title: t("broadcasts.title"),
        url: `/space/${workspaceId}/broadcasts`,
        icon: RadioIcon,
        permission: PERMISSION_NAV.broadcasts,
      },
      {
        group: "builder",
        id: "sequences",
        title: t("sequences.title"),
        url: `/space/${workspaceId}/sequences`,
        icon: ChevronsRight,
        permission: PERMISSION_NAV.sequences,
      },
      {
        group: "builder",
        id: "triggers",
        title: t("triggers.title"),
        url: `/space/${workspaceId}/triggers`,
        icon: LightbulbIcon,
        permission: PERMISSION_NAV.triggers,
      },
      {
        group: "builder",
        id: "webhooks",
        title: t("webhooks.title"),
        url: `/space/${workspaceId}/webhooks`,
        icon: WebhookIcon,
        permission: PERMISSION_NAV.webhooks,
      },
      {
        group: "builder",
        id: "posts",
        title: t("posts.title"),
        url: `/space/${workspaceId}/posts`,
        icon: NewspaperIcon,
        permission: PERMISSION_NAV.posts,
      },
      {
        group: "builder",
        id: "tools",
        title: t("tools.title"),
        url: `/space/${workspaceId}/tools`,
        icon: WrenchIcon,
        permission: PERMISSION_NAV.flows,
      },
      {
        group: "settings",
        id: "settings",
        title: t("settings.title"),
        url: `/space/${workspaceId}/settings/general`,
        icon: SlidersHorizontalIcon,
        permission: "superAdmin",
      },
    ] satisfies SidebarNavItem[],
  }

  const isNavItemVisible = (item: SidebarNavItem): boolean => {
    // `visible` overrides the default single-permission gate below for an
    // item whose rule isn't a plain permission flag (Calls, see
    // `callHistoryNavVisible`).
    if (item.visible !== undefined) {
      return item.visible
    }
    // Items gated on the `contacts` flag (Contacts, Inbox) use the shared
    // contacts-access rule, which also admits assigned-only members.
    if (item.permission === PERMISSION_NAV.contacts) {
      return hasContactsAccess(permissions)
    }
    return item.permission
      ? hasWorkspacePermission(permissions, item.permission)
      : false
  }

  const navItems = data.navMain
    .filter((item) => !envHiddenFeatures.includes(item.id))
    .filter(isNavItemVisible)
    .map((item) => ({
      ...item,
      disabled:
        scheduledForDeletion &&
        !item.url.endsWith(SETTINGS_GENERAL_URL_SEGMENT),
      // Pinned flows sit under "Flows" as quick links.
      items:
        item.id === "flows" && canSeeFlows
          ? pinnedFlows.map((flow) => ({
              title: flow.name,
              url: `/space/${workspaceId}/flows/${flow.flowId}`,
              icon: StarIcon,
            }))
          : undefined,
    }))

  const peopleOrder = ["inbox", "dashboard"]
  const peopleItems = navItems
    .filter((item) => item.group === "people")
    .sort((a, b) => peopleOrder.indexOf(a.id) - peopleOrder.indexOf(b.id))
  const builderItems = navItems.filter((item) => item.group === "builder")
  const settingsItems = navItems.filter((item) => item.group === "settings")

  const processesUrl = `/space/${workspaceId}/processes`
  const processItems = canSeeFlows
    ? [
        {
          title: t("processes.all"),
          url: processesUrl,
          icon: LayoutGridIcon,
          exact: true,
          disabled: scheduledForDeletion,
        },
        ...processes.slice(0, SIDEBAR_PROCESSES_LIMIT).map((process) => ({
          title: process.name,
          url: `${processesUrl}/${process.id}`,
          icon: CircleIcon,
          iconClassName: `size-2.5 mx-[5px] ${colorClassesOf(process.color).dot} rounded-full text-transparent`,
          disabled: scheduledForDeletion,
        })),
        ...(processes.length > SIDEBAR_PROCESSES_LIMIT
          ? [
              {
                title: t("processes.nav.more", {
                  count: processes.length - SIDEBAR_PROCESSES_LIMIT,
                }),
                url: `${processesUrl}?all=1`,
                icon: EllipsisIcon,
                disabled: scheduledForDeletion,
              },
            ]
          : []),
      ]
    : []

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader className="gap-0 px-0 py-0">
        <div className="flex h-12 items-center gap-1 border-b px-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <Link
            className="flex min-w-0 flex-1 items-center group-data-[collapsible=icon]:hidden"
            href="/"
          >
            <BrandIcon alt="Brand" />
          </Link>
          <SidebarToggleButton />
        </div>
        <div className="border-b px-1">
          <WorkspaceSwitcher workspaces={allWorkspaces} />
        </div>
        {!scheduledForDeletion && (
          <div className="px-2 pt-2">
            <SidebarSearchTrigger />
          </div>
        )}
      </SidebarHeader>
      <SidebarContent>
        <SidebarSectionMenu
          disabled={scheduledForDeletion}
          disabledTooltip={t("workspace.deletion.navDisabledTooltip")}
          menus={sectionMenus}
        >
          {processItems.length > 0 ? (
            <NavMain
              action={
                scheduledForDeletion
                  ? undefined
                  : {
                      title: t("processes.create"),
                      url: `${processesUrl}?new=1`,
                      icon: PlusIcon,
                    }
              }
              disabledTooltip={t("workspace.deletion.navDisabledTooltip")}
              items={processItems}
              label={t("processes.nav.processes")}
            />
          ) : null}
          {peopleItems.length > 0 ? (
            <NavMain
              disabledTooltip={t("workspace.deletion.navDisabledTooltip")}
              items={peopleItems}
              label={t("processes.nav.people")}
            />
          ) : null}
          {builderItems.length > 0 ? (
            <NavMain
              collapsibleKey={`builder-details:${workspaceId}`}
              disabledTooltip={t("workspace.deletion.navDisabledTooltip")}
              items={builderItems}
              label={t("processes.nav.builder")}
            />
          ) : null}
          {settingsItems.length > 0 ? (
            <NavMain
              disabledTooltip={t("workspace.deletion.navDisabledTooltip")}
              items={settingsItems}
            />
          ) : null}
        </SidebarSectionMenu>
      </SidebarContent>
      <SidebarFooter>
        <NavUsage
          metrics={quota.metrics}
          planStatus={quota.planStatus}
          trialEndsAt={quota.trialEndsAt}
        />
        <NavUser
          canAccessManage={canAccessManage}
          isSuperAdmin={isSuperAdmin}
          planName={quota.planName}
          staffNotificationsAvailable={staffNotificationsAvailable}
          user={data.user}
          workspaceId={workspaceId}
        />
        <NavHelp />
      </SidebarFooter>
    </Sidebar>
  )
}
