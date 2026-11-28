import { NavLink } from 'react-router'

import { NAV_GROUPS, PAGE_ICONS, PAGE_PATHS, pageLabel } from '@/app/navigation'
import { preloadPage } from '@/app/pageChunks'
import { BrandMark } from '@/components/common/BrandMark'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar'
import { canAccess, type UserRole } from '@/lib/auth/access'
import type { PageId } from '@/types/navigation'
import { UserMenu } from './UserMenu'

interface AppSidebarProps {
  role: UserRole
  activePage: PageId
}

function SidebarBrand() {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton size="lg" asChild>
          <NavLink to="/">
            <span className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
              <BrandMark className="h-4 w-auto" />
            </span>
            <span className="grid flex-1 text-left leading-tight">
              <span className="truncate text-sm font-semibold">Rahardjo Coffee</span>
              <span className="truncate text-xs text-muted-foreground">Finance & Inventory</span>
            </span>
          </NavLink>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

export function AppSidebar({ role, activePage }: AppSidebarProps) {
  const { isMobile, setOpenMobile } = useSidebar()
  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false)
  }

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <SidebarBrand />
      </SidebarHeader>

      <SidebarContent>
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((id) => canAccess(role, id))
          if (items.length === 0) return null
          return (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarMenu>
                {items.map((id) => {
                  const Icon = PAGE_ICONS[id]
                  return (
                    <SidebarMenuItem key={id}>
                      <SidebarMenuButton
                        asChild
                        isActive={id === activePage}
                        tooltip={pageLabel(id)}
                        className="h-10 data-[active=true]:font-semibold md:h-8 [&[data-active=true]>svg]:text-primary"
                      >
                        <NavLink
                          to={PAGE_PATHS[id]}
                          onClick={closeOnMobile}
                          onPointerEnter={() => preloadPage(id)}
                          onFocus={() => preloadPage(id)}
                        >
                          <Icon />
                          <span>{pageLabel(id)}</span>
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroup>
          )
        })}
      </SidebarContent>

      <SidebarFooter>
        <UserMenu />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
