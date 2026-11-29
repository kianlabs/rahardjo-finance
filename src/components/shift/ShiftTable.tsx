import { useMemo, useState } from 'react'
import { PackageOpen } from 'lucide-react'
import { useDensity } from '@/app/density'
import { EmptyState } from '@/components/ui/states'
import type { ShiftLineInput } from '@/lib/shift/calc'
import { ShiftItemCard } from './ShiftItemCard'
import { ShiftLinesTable } from './ShiftLinesTable'
import type { ShiftLineChangeHandler } from './shiftLineFields'
import { ShiftTableToolbar, type ShiftLineFilter, type ShiftViewMode } from './ShiftTableToolbar'
import { useMediaQuery } from './useMediaQuery'

interface ShiftTableProps {
  lines: ShiftLineInput[]
  isReadOnly: boolean
  canEditOpening?: boolean
  openingHint?: string
  errorsByItem: Record<string, string>
  onChangeLine: ShiftLineChangeHandler
}

const hasWasteOrCalibration = (l: ShiftLineInput) => l.waste_qty > 0 || l.calibration_qty > 0
const isLineFilled = (l: ShiftLineInput) =>
  l.incoming_1_qty > 0 ||
  l.incoming_2_qty > 0 ||
  l.sold_qty > 0 ||
  l.calibration_qty > 0 ||
  l.waste_qty > 0

function matchesLine(
  line: ShiftLineInput,
  query: string,
  filter: ShiftLineFilter,
  category: string,
): boolean {
  if (category !== 'all' && (line.category_name || '') !== category) return false
  const q = query.trim().toLowerCase()
  const matchSearch =
    q === '' ||
    (line.item_name || '').toLowerCase().includes(q) ||
    (line.item_code || '').toLowerCase().includes(q) ||
    (line.category_name || '').toLowerCase().includes(q) ||
    (line.unit_symbol || '').toLowerCase().includes(q)
  if (!matchSearch) return false
  if (filter === 'filled') return isLineFilled(line)
  if (filter === 'unfilled') return !isLineFilled(line)
  if (filter === 'waste') return hasWasteOrCalibration(line)
  if (filter === 'negative') return line.closing_qty < 0
  return true
}

// Phones (and touch tablets in portrait) get labelled item cards. Laptops default to the wide table;
// touch devices default to cards even when the table is available.
export function ShiftTable({
  lines,
  isReadOnly,
  canEditOpening = false,
  openingHint,
  errorsByItem,
  onChangeLine,
}: ShiftTableProps) {
  const isTouch = useDensity() === 'touch'
  const isDesktop = useMediaQuery(isTouch ? '(min-width: 1024px)' : '(min-width: 768px)')
  const [viewMode, setViewMode] = useState<ShiftViewMode>(isTouch ? 'card' : 'table')
  const [searchQuery, setSearchQuery] = useState('')
  const [filter, setFilter] = useState<ShiftLineFilter>('all')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')

  const categories = useMemo(() => {
    const countsByCat = new Map<string, number>()
    for (const line of lines) {
      if (line.category_name) {
        countsByCat.set(line.category_name, (countsByCat.get(line.category_name) ?? 0) + 1)
      }
    }
    return Array.from(countsByCat.entries())
      .sort(([a], [b]) => a.localeCompare(b, 'id'))
      .map(([name, count]) => ({ name, count }))
  }, [lines])

  const filteredLines = useMemo(
    () => lines.filter((l) => matchesLine(l, searchQuery, filter, selectedCategory)),
    [lines, searchQuery, filter, selectedCategory],
  )
  const counts = useMemo(() => {
    const filled = lines.filter(isLineFilled).length
    return {
      all: lines.length,
      filled,
      unfilled: lines.length - filled,
      waste: lines.filter(hasWasteOrCalibration).length,
      negative: lines.filter((l) => l.closing_qty < 0).length,
    }
  }, [lines])

  if (lines.length === 0) {
    return (
      <EmptyState
        icon={<PackageOpen />}
        title="Belum ada bahan baku untuk shift ini"
        description="Pastikan master data bahan baku sudah aktif, atau buat draf agar stok awal terisi otomatis dari stok bar."
      />
    )
  }

  const emptyText = searchQuery.trim()
    ? `Tidak ada bahan yang cocok dengan "${searchQuery}".`
    : 'Tidak ada bahan untuk filter ini.'
  const showTable = isDesktop && viewMode === 'table'

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <ShiftTableToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filter={filter}
        onFilterChange={setFilter}
        counts={counts}
        categories={categories}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        showViewToggle={isDesktop}
      />
      {showTable ? (
        <ShiftLinesTable
          lines={filteredLines}
          isReadOnly={isReadOnly}
          canEditOpening={canEditOpening}
          openingHint={openingHint}
          errorsByItem={errorsByItem}
          emptyText={emptyText}
          onChangeLine={onChangeLine}
        />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {filteredLines.map((line) => (
            <ShiftItemCard
              key={line.item_id}
              line={line}
              isReadOnly={isReadOnly}
              canEditOpening={canEditOpening}
              openingHint={openingHint}
              error={errorsByItem[line.item_id]}
              onChange={onChangeLine}
            />
          ))}
          {filteredLines.length === 0 && (
            <p className="col-span-full rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
              {emptyText}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
