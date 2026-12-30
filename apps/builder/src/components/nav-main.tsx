"use client"

import { Badge } from "@chatbotx.io/ui/components/ui/badge"
import {
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@chatbotx.io/ui/components/ui/sidebar"
import { cn } from "@chatbotx.io/ui/lib/utils"
import { ChevronRightIcon, type LucideIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"

type NavItem = {
  title: string
  url: string
  icon?: LucideIcon
  /** Extra classes for the icon (a colored dot for processes). */
  iconClassName?: string
  isActive?: boolean
  /** Active only on this exact path, not on its children. */
  exact?: boolean
  /** Other paths that also light this item up (views of the same thing). */
  alsoActive?: string[]
  /** Quick links nested under the item (hidden while the sidebar is collapsed). */
  items?: { title: string; url: string; icon?: LucideIcon }[]
  crossZone?: boolean
  disabled?: boolean
  badge?: string
}

/** The collapsed rail hides the tag, so the tooltip it shows instead carries it. */
export const navItemTooltip = (
  item: Pick<NavItem, "badge" | "title">,
): string => (item.badge ? `${item.title} (${item.badge})` : item.title)

function NavItemContent({
  item,
  className,
  isActive,
  isDisabled,
  isCrossZone,
  onNavigate,
}: {
  item: NavItem
  className: string
  isActive: boolean
  isDisabled: boolean
  isCrossZone: boolean
  onNavigate: () => void
}) {
  const label = (
    <>
      {item.icon && (
        <item.icon className={cn("size-5 shrink-0", item.iconClassName)} />
      )}
      {/* Collapsed sidebar shows icons only; the label lives in the tooltip. */}
      <span className="truncate group-data-[collapsible=icon]:hidden">
        {item.title}
      </span>
      {item.badge ? (
        <Badge
          className="ms-auto px-1.5 text-[0.625rem] uppercase group-data-[collapsible=icon]:hidden"
          variant="secondary"
        >
          {item.badge}
        </Badge>
      ) : null}
    </>
  )

  if (isDisabled) {
    return <span className={className}>{label}</span>
  }

  if (isCrossZone) {
    // Cross-zone: use <a> to force full navigation outside the Next router
    return (
      <a
        className={className}
        href={item.url}
        onClick={onNavigate}
        rel="noopener noreferrer"
        target="_blank"
      >
        {label}
      </a>
    )
  }

  return (
    <Link
      aria-current={isActive ? "page" : undefined}
      className={className}
      href={item.url}
      onClick={onNavigate}
    >
      {label}
    </Link>
  )
}

const matchesPath = (pathname: string, url: string) =>
  pathname === url || pathname.startsWith(`${url}/`)

const isItemActive = (pathname: string, item: NavItem) =>
  item.isActive ||
  (item.alsoActive ?? []).some((url) => matchesPath(pathname, url)) ||
  (item.exact
    ? pathname === item.url
    : pathname === item.url || pathname.startsWith(`${item.url}/`))

export function NavMain({
  items,
  label,
  crossZone = false,
  disabledTooltip,
  action,
  collapsibleKey,
}: {
  items: NavItem[]
  label?: string
  crossZone?: boolean
  disabledTooltip?: string
  /** A small "+" next to the group label. */
  action?: { title: string; url: string; icon: LucideIcon }
  /**
   * Makes the group foldable under its label, closed by default and
   * remembered per browser under this key. Opens by itself when the current
   * page is one of its items. Icon-only sidebar always shows the items.
   */
  collapsibleKey?: string
}) {
  const pathname = usePathname()
  const hasActiveItem = items.some((item) => isItemActive(pathname, item))
  const [open, setOpen] = useState(!collapsibleKey)

  useEffect(() => {
    if (!collapsibleKey) {
      return
    }
    const stored = window.localStorage.getItem(
      `sidebar-group:${collapsibleKey}`,
    )
    setOpen(stored === "open" || hasActiveItem)
  }, [collapsibleKey, hasActiveItem])

  const toggle = () => {
    const next = !open
    setOpen(next)
    if (collapsibleKey) {
      window.localStorage.setItem(
        `sidebar-group:${collapsibleKey}`,
        next ? "open" : "closed",
      )
    }
  }

  const { setOpenMobile } = useSidebar()

  // On mobile the sidebar is a Sheet rendered over the page. Navigating leaves
  // it open on top of the destination, so close it as the link is followed.
  // No-op on desktop, where `openMobile` is not read.
  const closeMobileSidebar = () => setOpenMobile(false)

  return (
    <SidebarGroup>
      {label && collapsibleKey ? (
        <SidebarGroupLabel
          render={
            <button
              aria-expanded={open}
              className="w-full cursor-pointer hover:text-sidebar-foreground"
              onClick={toggle}
              type="button"
            />
          }
        >
          {label}
          <ChevronRightIcon
            className={cn("ms-auto transition-transform", open && "rotate-90")}
          />
        </SidebarGroupLabel>
      ) : null}
      {label && !collapsibleKey ? (
        <SidebarGroupLabel>{label}</SidebarGroupLabel>
      ) : null}
      {action ? (
        <SidebarGroupAction
          render={<Link href={action.url} />}
          title={action.title}
        >
          <action.icon />
          <span className="sr-only">{action.title}</span>
        </SidebarGroupAction>
      ) : null}
      <SidebarMenu
        className={cn(!open && "hidden group-data-[collapsible=icon]:flex")}
      >
        {items.map((item) => {
          const isActive = isItemActive(pathname, item)
          const linkClass = `flex w-full items-center gap-2 p-2 ${isActive ? "dark:text-gray-50" : "dark:text-gray-400"}`
          const isDisabled = Boolean(item.disabled)
          return (
            <SidebarMenuItem key={item.url}>
              <SidebarMenuButton
                aria-disabled={isDisabled}
                className="h-9 cursor-pointer p-0"
                isActive={isActive}
                tooltip={isDisabled ? disabledTooltip : navItemTooltip(item)}
              >
                <NavItemContent
                  className={linkClass}
                  isActive={Boolean(isActive)}
                  isCrossZone={crossZone || Boolean(item.crossZone)}
                  isDisabled={isDisabled}
                  item={item}
                  onNavigate={closeMobileSidebar}
                />
              </SidebarMenuButton>
              {!isDisabled && item.items && item.items.length > 0 && (
                <SidebarMenuSub>
                  {item.items.map((subItem) => (
                    <SidebarMenuSubItem key={subItem.url}>
                      <SidebarMenuSubButton
                        isActive={
                          pathname === subItem.url ||
                          pathname.startsWith(`${subItem.url}/`)
                        }
                        render={<Link href={subItem.url} />}
                        title={subItem.title}
                      >
                        {subItem.icon && <subItem.icon />}
                        <span>{subItem.title}</span>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  ))}
                </SidebarMenuSub>
              )}
            </SidebarMenuItem>
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}
