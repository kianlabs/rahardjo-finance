import { useState } from 'react'
import { ChevronsUpDown, KeyRound, LogOut, Pencil } from 'lucide-react'

import { ChangePinDialog } from '@/components/auth/ChangePinDialog'
import { EditNameModal } from '@/components/auth/EditNameModal'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { useAuth } from '@/lib/auth/useAuth'

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'R'
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function UserMenu() {
  const { profile, signOut } = useAuth()
  const { isMobile } = useSidebar()
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isPinOpen, setIsPinOpen] = useState(false)
  const [localName, setLocalName] = useState<string | null>(null)

  const roleName = profile?.role === 'ADMIN' ? 'Finance / Owner' : 'Barista'
  const displayName = localName ?? profile?.fullName ?? roleName

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar className="size-8 rounded-lg">
                <AvatarFallback className="rounded-lg text-xs font-semibold">
                  {initialsOf(displayName)}
                </AvatarFallback>
              </Avatar>
              <span className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{displayName}</span>
                <span className="truncate text-xs text-muted-foreground">{roleName}</span>
              </span>
              <ChevronsUpDown className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            side={isMobile ? 'bottom' : 'right'}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="font-normal">
              <div className="grid text-sm leading-tight">
                <span className="truncate font-medium">{displayName}</span>
                <span className="truncate text-xs text-muted-foreground">{roleName}</span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setIsEditOpen(true)}>
              <Pencil />
              Ubah nama
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setIsPinOpen(true)}>
              <KeyRound />
              Ganti PIN
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={() => void signOut()}>
              <LogOut />
              Keluar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>

      <ChangePinDialog isOpen={isPinOpen} onClose={() => setIsPinOpen(false)} />
      {profile && (
        <EditNameModal
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          currentName={displayName}
          userId={profile.id}
          onNameUpdated={setLocalName}
        />
      )}
    </SidebarMenu>
  )
}
