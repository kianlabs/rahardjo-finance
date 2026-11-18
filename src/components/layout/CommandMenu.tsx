import { useEffect } from 'react'
import { useNavigate } from 'react-router'

import { NAV_GROUPS, PAGE_ICONS, PAGE_PATHS, pageLabel } from '@/app/navigation'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { canAccess, type UserRole } from '@/lib/auth/access'
import { PAGES } from '@/types/navigation'

interface CommandMenuProps {
  role: UserRole
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Ranks whole-label prefix > word prefix > substring; no fuzzy letter skipping. */
function scoreMenuItem(value: string, search: string, keywords: string[] = []): number {
  const query = search.trim().toLowerCase()
  if (!query) return 1
  const label = value.toLowerCase()
  if (label.startsWith(query)) return 1
  if (label.split(/\s+/).some((word) => word.startsWith(query))) return 0.8
  if (label.includes(query)) return 0.6
  return keywords.some((keyword) => keyword.toLowerCase().includes(query)) ? 0.3 : 0
}

export function CommandMenu({ role, open, onOpenChange }: CommandMenuProps) {
  const navigate = useNavigate()

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        onOpenChange(!open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onOpenChange])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader className="sr-only">
        <DialogTitle>Cari halaman</DialogTitle>
        <DialogDescription>Ketik nama modul untuk berpindah halaman</DialogDescription>
      </DialogHeader>
      <DialogContent className="overflow-hidden p-0" showCloseButton={false}>
        <Command filter={scoreMenuItem} className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-item]]:py-3">
          <CommandInput placeholder="Cari modul, mis. gudang, laba rugi…" />
          <CommandList>
            <CommandEmpty>Modul tidak ditemukan.</CommandEmpty>
            {NAV_GROUPS.map((group) => {
              const items = group.items.filter((id) => canAccess(role, id))
              if (items.length === 0) return null
              return (
                <CommandGroup key={group.label} heading={group.label}>
                  {items.map((id) => {
                    const Icon = PAGE_ICONS[id]
                    return (
                      <CommandItem
                        key={id}
                        value={pageLabel(id)}
                        keywords={[PAGES[id].title, PAGES[id].subtitle]}
                        onSelect={() => {
                          navigate(PAGE_PATHS[id])
                          onOpenChange(false)
                        }}
                      >
                        <Icon />
                        <span>{pageLabel(id)}</span>
                      </CommandItem>
                    )
                  })}
                </CommandGroup>
              )
            })}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
