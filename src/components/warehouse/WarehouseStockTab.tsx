import { useMemo, useState } from 'react'
import { ArrowRightLeft, PackageOpen, Search } from 'lucide-react'
import { toast } from 'sonner'

import { DataTable } from '@/components/data-table/DataTable'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { filterStockItems } from '@/lib/warehouse/mapStock'
import type { PageId } from '@/types/navigation'
import type { GroupedStockItem, StockStatus } from '@/types/warehouse'
import { buildStockColumns } from './stockColumns'
import { useWarehouseStock } from './useWarehouseStock'
import { WarehouseSummaryCards } from './WarehouseSummaryCards'
import { WarehouseTransferModal } from './WarehouseTransferModal'

type StatusFilter = 'all' | StockStatus

interface WarehouseStockTabProps {
  showCosts: boolean
  onNavigate?: (page: PageId) => void
}

export function WarehouseStockTab({ showCosts, onNavigate }: WarehouseStockTabProps) {
  const { loading, error, groupedItems, summary, categories, reload } = useWarehouseStock(showCosts)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [category, setCategory] = useState('all')
  const [transferOpen, setTransferOpen] = useState(false)
  const [transferTarget, setTransferTarget] = useState<GroupedStockItem | null>(null)

  const filtered = useMemo(
    () => filterStockItems(groupedItems, search, category, status),
    [groupedItems, search, category, status],
  )
  const columns = useMemo(
    () =>
      buildStockColumns(showCosts, (item) => {
        setTransferTarget(item)
        setTransferOpen(true)
      }),
    [showCosts],
  )

  if (loading) return <Skeleton className="h-96 rounded-xl" />
  if (error && groupedItems.length === 0) return <ErrorState message={error} onRetry={reload} />
  if (groupedItems.length === 0) {
    return (
      <EmptyState
        icon={<PackageOpen />}
        title="Stok belum tersedia"
        description="Stok awal diisi dari stock opname bersama."
        actionLabel="Buka Master Data"
        onAction={() => onNavigate?.('master')}
      />
    )
  }

  const counts: Record<StatusFilter, number> = {
    all: summary.totalItems,
    aman: summary.safeCount,
    restock: summary.needRestockCount,
    habis: summary.outOfStockCount,
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      {error && <ErrorState message={error} onRetry={reload} />}
      <WarehouseSummaryCards summary={summary} showCosts={showCosts} />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative lg:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau kode item…"
            aria-label="Cari item"
            className="h-11 pl-8 text-base md:h-9 md:text-sm"
          />
        </div>
        <ToggleGroup
          type="single"
          variant="outline"
          value={status}
          onValueChange={(value) => value && setStatus(value as StatusFilter)}
          aria-label="Filter status stok"
          className="flex-wrap"
        >
          {([['all', 'Semua'], ['aman', 'Aman'], ['restock', 'Restock'], ['habis', 'Habis']] as const).map(([key, label]) => (
            <ToggleGroupItem key={key} value={key} className="h-11 px-3 md:h-9">
              {label} <span className="ml-1 text-xs text-muted-foreground num">{counts[key]}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex gap-2 lg:ml-auto">
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="h-11 w-full sm:w-48 md:h-9" aria-label="Filter kategori">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua kategori</SelectItem>
              {categories.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            onClick={() => {
              setTransferTarget(null)
              setTransferOpen(true)
            }}
          >
            <ArrowRightLeft />
            Ambil ke bar
          </Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        pageSize={15}
        emptyTitle="Tidak ada item yang cocok"
        emptyDescription="Ubah kata kunci atau pilih filter Semua."
      />

      <WarehouseTransferModal
        isOpen={transferOpen}
        onClose={() => setTransferOpen(false)}
        items={groupedItems}
        preselectedItemId={transferTarget?.itemId}
        onSuccess={(message) => {
          setTransferOpen(false)
          setTransferTarget(null)
          toast.success(message)
          reload()
        }}
      />
    </div>
  )
}
