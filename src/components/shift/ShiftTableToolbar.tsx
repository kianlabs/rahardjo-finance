import { AlertTriangle, LayoutGrid, Rows3, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export type ShiftLineFilter = 'all' | 'waste' | 'negative'
export type ShiftViewMode = 'card' | 'table'

interface ShiftTableToolbarProps {
  searchQuery: string
  onSearchChange: (value: string) => void
  filter: ShiftLineFilter
  onFilterChange: (value: ShiftLineFilter) => void
  counts: { all: number; waste: number; negative: number }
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
  viewMode,
  onViewModeChange,
  showViewToggle,
}: ShiftTableToolbarProps) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
      <div className="relative flex-1 lg:max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Cari bahan (kopi, susu, sirup, cup)"
          aria-label="Cari bahan baku"
          className="h-11 pl-9 text-base md:h-9 md:text-sm"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
        <ToggleGroup
          type="single"
          variant="outline"
          value={filter}
          onValueChange={(v) => v && onFilterChange(v as ShiftLineFilter)}
          aria-label="Filter bahan"
          className="flex-wrap"
        >
          <ToggleGroupItem value="all" className="h-11 md:h-9">
            Semua <span className="num text-muted-foreground">{counts.all}</span>
          </ToggleGroupItem>
          <ToggleGroupItem value="waste" className="h-11 md:h-9">
            Kalibrasi & rusak <span className="num text-muted-foreground">{counts.waste}</span>
          </ToggleGroupItem>
          {counts.negative > 0 && (
            <ToggleGroupItem value="negative" className="h-11 text-danger-foreground md:h-9">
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
  )
}
