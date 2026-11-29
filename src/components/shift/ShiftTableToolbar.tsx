import { AlertTriangle, LayoutGrid, Rows3, Search, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'

export type ShiftLineFilter = 'all' | 'filled' | 'unfilled' | 'waste' | 'negative'
export type ShiftViewMode = 'card' | 'table'

export interface ShiftCategoryOption {
  name: string
  count: number
}

interface ShiftTableToolbarProps {
  searchQuery: string
  onSearchChange: (value: string) => void
  filter: ShiftLineFilter
  onFilterChange: (value: ShiftLineFilter) => void
  counts: { all: number; filled: number; unfilled: number; waste: number; negative: number }
  categories?: ShiftCategoryOption[]
  selectedCategory?: string
  onCategoryChange?: (category: string) => void
  viewMode: ShiftViewMode
  onViewModeChange: (value: ShiftViewMode) => void
  showViewToggle: boolean
}

export function ShiftTableToolbar({
  searchQuery,
  onSearchChange,
  filter,
  onFilterChange,
  counts,
  categories = [],
  selectedCategory = 'all',
  onCategoryChange,
  viewMode,
  onViewModeChange,
  showViewToggle,
}: ShiftTableToolbarProps) {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5">
      <div className="flex min-w-0 flex-col gap-2.5 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari bahan atau kode (kopi, susu, sirup, cup)"
            aria-label="Cari bahan baku"
            className="h-11 pr-9 pl-9 text-base md:h-9 md:text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Hapus pencarian"
              className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="flex w-full min-w-0 items-center gap-2 overflow-x-auto pb-0.5 lg:ml-auto lg:w-auto lg:overflow-visible lg:pb-0">
          <ToggleGroup
            type="single"
            variant="outline"
            value={filter}
            onValueChange={(v) => v && onFilterChange(v as ShiftLineFilter)}
            aria-label="Filter bahan"
            className="flex-nowrap"
          >
            <ToggleGroupItem value="all" className="h-10 shrink-0 whitespace-nowrap md:h-9">
              Semua <span className="num text-muted-foreground">{counts.all}</span>
            </ToggleGroupItem>
            <ToggleGroupItem value="unfilled" className="h-10 shrink-0 whitespace-nowrap md:h-9">
              Belum diisi <span className="num text-muted-foreground">{counts.unfilled}</span>
            </ToggleGroupItem>
            <ToggleGroupItem value="filled" className="h-10 shrink-0 whitespace-nowrap md:h-9">
              Sudah diisi <span className="num text-muted-foreground">{counts.filled}</span>
            </ToggleGroupItem>
            <ToggleGroupItem value="waste" className="h-10 shrink-0 whitespace-nowrap md:h-9">
              Kalibrasi &amp; rusak <span className="num text-muted-foreground">{counts.waste}</span>
            </ToggleGroupItem>
            {counts.negative > 0 && (
              <ToggleGroupItem value="negative" className="h-10 shrink-0 whitespace-nowrap text-danger-foreground md:h-9">
                <AlertTriangle aria-hidden="true" />
                Minus <span className="num">{counts.negative}</span>
              </ToggleGroupItem>
            )}
          </ToggleGroup>
          {showViewToggle && (
            <ToggleGroup
              type="single"
              variant="outline"
              value={viewMode}
              onValueChange={(v) => v && onViewModeChange(v as ShiftViewMode)}
              aria-label="Tampilan"
            >
              <ToggleGroupItem value="table" aria-label="Tampilan tabel">
                <Rows3 />
                Tabel
              </ToggleGroupItem>
              <ToggleGroupItem value="card" aria-label="Tampilan kartu">
                <LayoutGrid />
                Kartu
              </ToggleGroupItem>
            </ToggleGroup>
          )}
        </div>
      </div>

      {categories.length > 1 && onCategoryChange && (
        <div
          role="group"
          aria-label="Filter kategori bahan"
          className="flex w-full min-w-0 items-center gap-1.5 overflow-x-auto pb-0.5"
        >
          <button
            type="button"
            onClick={() => onCategoryChange('all')}
            aria-pressed={selectedCategory === 'all'}
            className={cn(
              'inline-flex h-8 shrink-0 items-center gap-1 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors',
              selectedCategory === 'all'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'bg-background text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            Semua kategori
          </button>
          {categories.map((cat) => {
            const active = selectedCategory === cat.name
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() => onCategoryChange(cat.name)}
                aria-pressed={active}
                className={cn(
                  'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors',
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'bg-background text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                <span>{cat.name}</span>
                <span className={cn('num text-[11px]', active ? 'text-primary-foreground/80' : 'text-muted-foreground')}>
                  {cat.count}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
