"use client"

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@chatbotx.io/ui/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@chatbotx.io/ui/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@chatbotx.io/ui/components/ui/sidebar"
import {
  BellRingIcon,
  CreditCard,
  Crown,
  Package,
  Settings2,
  ShieldCheck,
  UserCog,
} from "lucide-react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { UpgradePlanDialog } from "@/enterprise/features/billing/upgrade-plan-dialog"
import { isCloud } from "@/env"
import { SignOut } from "@/features/auth/sign-out"
import { StaffNotificationsDialog } from "@/features/staff-notifications/components/staff-notifications-dialog"
import { RefreshAllChannelTokensButton } from "@/features/workspaces/components/refresh-all-channel-tokens-button"
import { useUserAvatarUrl } from "@/lib/auth/avatar"
import { useBillingEnabled } from "./billing-enabled-provider"
import { LangSelector } from "./lang-selector"
import { ThemeSwitcher } from "./theme-switcher"

export function NavUser({
  user,
  canAccessManage,
  isSuperAdmin,
  planName,
  workspaceId,
  staffNotificationsAvailable = false,
}: {
  user: {
    name: string
    email: string
    avatar: string
  }
  canAccessManage?: boolean
  isSuperAdmin?: boolean
  planName?: string | null
  workspaceId?: string
  /** The platform Telegram notifier bot is configured (server env). */
  staffNotificationsAvailable?: boolean
}) {
  const { isMobile } = useSidebar()
  const t = useTranslations()
  const [upgradeOpen, setUpgradeOpen] = useState(false)
  const [staffNotificationsOpen, setStaffNotificationsOpen] = useState(false)
  const showStaffNotifications = Boolean(
    staffNotificationsAvailable && workspaceId,
  )
  const avatarUrl = useUserAvatarUrl(user.avatar)
  const billingEnabled = useBillingEnabled()

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        {billingEnabled && (
          <UpgradePlanDialog onOpenChange={setUpgradeOpen} open={upgradeOpen} />
        )}
        {showStaffNotifications && workspaceId && (
          <StaffNotificationsDialog
            onOpenChange={setStaffNotificationsOpen}
            open={staffNotificationsOpen}
            workspaceId={workspaceId}
          />
        )}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                size="lg"
              >
                <Avatar className="h-8 w-8 rounded-lg">
                  <AvatarImage alt={user.name} src={avatarUrl ?? ""} />
                  <AvatarFallback className="rounded-lg">
                    {user.name.slice(0, 2) || "  "}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-start text-sm leading-tight">
                  <span className="truncate font-semibold">{user.name}</span>
                  <span className="truncate text-muted-foreground text-xs">
                    {user.email}
                  </span>
                </div>
              </SidebarMenuButton>
            }
          />
          <DropdownMenuContent
            align="end"
            className="w-(--anchor-width) min-w-72 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="h-auto p-0 font-normal"
                render={
                  <Link
                    className="flex items-center gap-2 px-1 py-1.5 text-start text-sm"
                    href="/account"
                  >
                    <Avatar className="h-8 w-8 rounded-lg">
                      <AvatarImage alt={user.name} src={avatarUrl ?? ""} />
                      <AvatarFallback className="rounded-lg">
                        {user.name.slice(0, 2) || "  "}
                      </AvatarFallback>
                    </Avatar>
                    <div className="grid flex-1 text-start text-sm leading-tight">
                      <span className="truncate font-semibold">
                        {user.name}
                      </span>
                      <span className="truncate text-muted-foreground text-xs">
                        {user.email}
                      </span>
                    </div>
                  </Link>
                }
              />
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                render={
                  <Link href="/account">
                    <UserCog className="me-2 h-4 w-4" />
                    {t("account.title")}
                  </Link>
                }
              />
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            {/* Plan + upgrade only where the deployment bills its users. */}
            {billingEnabled && (
              <>
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="font-normal text-muted-foreground text-xs">
                    {t("billing.plan.label", {
                      plan: planName ?? t("billing.plan.free"),
                    })}
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    closeOnClick={false}
                    onClick={() => {
                      setUpgradeOpen(true)
                    }}
                  >
                    <Crown className="me-2 h-4 w-4" />
                    {t("actions.upgradePlan")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    render={
                      <a href="/portal/billing">
                        <CreditCard className="me-2 h-4 w-4" />
                        {t("billing.title")}
                      </a>
                    }
                  />
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
              </>
            )}
            {showStaffNotifications && (
              <>
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    onClick={() => {
                      setStaffNotificationsOpen(true)
                    }}
                  >
                    <BellRingIcon className="me-2 h-4 w-4" />
                    {t("staffNotifications.menuItem")}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuGroup>
              <DropdownMenuItem closeOnClick={false}>
                {t("fields.language.label")}
                <LangSelector />
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="justify-between"
                closeOnClick={false}
              >
                {t("fields.theme.label")}
                <ThemeSwitcher />
              </DropdownMenuItem>
            </DropdownMenuGroup>
            {(isSuperAdmin || canAccessManage) && (
              <>
                <DropdownMenuGroup>
                  {isSuperAdmin && (
                    <DropdownMenuItem
                      render={
                        <Link href="/admin">
                          <ShieldCheck className="h-4 w-4" />
                          {t("actions.admin")}
                        </Link>
                      }
                    />
                  )}
                  {/* Self-hosted enterprise admin: jump to the plans portal (another
                      Next.js zone, so a plain anchor). */}
                  {isSuperAdmin && billingEnabled && !isCloud() && (
                    <DropdownMenuItem
                      render={
                        <a href="/portal">
                          <Package className="h-4 w-4" />
                          {t("manageSidebar.portalBilling")}
                        </a>
                      }
                    />
                  )}
                  {isCloud() && canAccessManage && (
                    <DropdownMenuItem
                      render={
                        <Link href="/manage">
                          <Settings2 className="h-4 w-4" />
                          {t("actions.manage")}
                        </Link>
                      }
                    />
                  )}
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem render={<RefreshAllChannelTokensButton />} />
            <DropdownMenuItem render={<SignOut />} />
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
