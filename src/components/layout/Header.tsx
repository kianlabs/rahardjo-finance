import { Search } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'

interface HeaderProps {
  title: string
  subtitle?: string
  roleLabel: string
  onOpenSearch: () => void
}

const todayFormatter = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
})

export function Header({ title, subtitle, roleLabel, onOpenSearch }: HeaderProps) {
  return (
    <header className="z-20 flex shrink-0 items-center gap-2 rounded-t-xl border-b bg-background/95 px-3 py-1.5 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:sticky sm:top-0 sm:flex-col sm:items-stretch sm:gap-3 sm:px-4 sm:py-3 md:px-6">
      <div className="contents sm:flex sm:items-center sm:gap-2">
        <SidebarTrigger className="-ml-1 size-11 md:size-8" aria-label="Buka atau tutup menu" />
        <Separator orientation="vertical" className="mr-1 hidden data-[orientation=vertical]:h-4 sm:block" />
        <span className="hidden text-sm text-muted-foreground sm:inline">
          {todayFormatter.format(new Date())}
        </span>
        <div className="order-3 ml-auto flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onOpenSearch}
            className="w-11 justify-center text-muted-foreground sm:w-56 sm:justify-between"
            aria-label="Cari halaman"
          >
            <span className="flex items-center gap-2">
              <Search />
              <span className="hidden sm:inline">Cari modul…</span>
            </span>
            <kbd className="pointer-events-none hidden rounded border bg-muted px-1.5 font-mono text-[10px] font-medium sm:inline [[data-density=touch]_&]:hidden">
              Ctrl K
            </kbd>
          </Button>
          <Badge
            variant="outline"
            className={
              roleLabel === 'Barista'
                ? 'hidden border-warning-border bg-warning-soft text-warning-foreground md:inline-flex'
                : 'hidden border-primary/25 bg-primary/10 text-primary md:inline-flex'
            }
          >
            {roleLabel}
          </Badge>
        </div>
      </div>
      <div className="order-2 min-w-0 flex-1 sm:flex-none">
        <h1 className="truncate text-base font-semibold tracking-tight sm:text-xl md:text-2xl">{title}</h1>
        {subtitle && <p className="mt-0.5 hidden text-sm text-muted-foreground sm:block">{subtitle}</p>}
      </div>
    </header>
  )
}
