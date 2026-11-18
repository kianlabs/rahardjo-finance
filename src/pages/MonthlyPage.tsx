import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { MonthlyEditModal } from '@/components/monthly/MonthlyEditModal'
import { MonthlyLimitWatchCard } from '@/components/monthly/MonthlyLimitWatchCard'
import { MonthlyMonthPicker } from '@/components/monthly/MonthlyMonthPicker'
import { MonthlySummaryCards } from '@/components/monthly/MonthlySummaryCards'
import { MonthlyUsageTable } from '@/components/monthly/MonthlyUsageTable'
import type { MonthlyTab } from '@/components/monthly/monthlyColumns'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { exportMonthlyUsageCsv } from '@/lib/export/csv'
import { formatMonthIndonesian, getCurrentYearMonth } from '@/lib/monthly/dateUtils'
import type { MonthlyItemUsage } from '@/lib/monthly/types'
import { useMonthlyRecap } from '@/lib/monthly/useMonthlyRecap'
import type { PageId } from '@/types/navigation'

interface MonthlyPageProps {
  canEditLimits?: boolean
  onNavigate?: (page: PageId) => void
}

const TABS: { value: MonthlyTab; label: string }[] = [
  { value: 'ringkasan', label: 'Ringkasan' },
  { value: 'sold', label: 'Terjual' },
  { value: 'kalibrasi', label: 'Kalibrasi' },
  { value: 'hpp', label: 'Total pemakaian (HPP)' },
]

function isNearLimit(item: MonthlyItemUsage): boolean {
  return (
    item.status === 'WARNING' ||
    item.status === 'OVER_LIMIT' ||
    (item.percentageOfLimit !== null && item.percentageOfLimit >= 80)
  )
}

export function MonthlyPage({ canEditLimits = false, onNavigate }: MonthlyPageProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentYearMonth())
  const [editingItem, setEditingItem] = useState<MonthlyItemUsage | null>(null)
  const [activeTab, setActiveTab] = useState<MonthlyTab>('ringkasan')
  const { items, summary, isLoading, error, reload } = useMonthlyRecap(selectedMonth)
  const warningItems = useMemo(() => items.filter(isNearLimit), [items])

  return (
    <div className="grid gap-4 md:gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid gap-0.5">
          <h2 className="text-lg font-semibold tracking-tight">Rekap {formatMonthIndonesian(selectedMonth)}</h2>
          <p className="text-sm text-muted-foreground">Pemakaian bahan dari laporan shift dibanding batas bulanan.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthlyMonthPicker value={selectedMonth} onChange={setSelectedMonth} disabled={isLoading} />
          <Button
            variant="outline"
            className="h-11 md:h-9"
            onClick={() => exportMonthlyUsageCsv(items, { yearMonth: selectedMonth })}
          >
            <Download />
            Export Excel
          </Button>
        </div>
      </div>

      {error && <ErrorState title="Rekap bulanan gagal dimuat" message={error} onRetry={reload} />}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((key) => (
            <Skeleton key={key} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : (
        items.length > 0 && <MonthlySummaryCards summary={summary} />
      )}

      <Card>
        <CardHeader>
          <CardTitle>Pemakaian bahan baku</CardTitle>
          <CardDescription>
            {!isLoading && items.length > 0
              ? `${items.length} bahan tercatat pada ${formatMonthIndonesian(selectedMonth)} · total pemakaian dari laporan shift bulan ini`
              : 'Total pemakaian dari laporan shift bulan ini'}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as MonthlyTab)}>
            <TabsList className="h-11 w-full justify-start overflow-x-auto sm:w-fit md:h-9">
              {TABS.map((tab) => (
                <TabsTrigger key={tab.value} value={tab.value} className="px-3">
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          {isLoading ? (
            <Skeleton className="h-80 w-full rounded-lg" />
          ) : items.length === 0 ? (
            <EmptyState
              title="Belum ada data pemakaian bulan ini"
              description="Belum ada laporan shift yang tercatat untuk bulan yang dipilih."
              actionLabel="Buka Laporan Shift"
              onAction={() => onNavigate?.('shift')}
            />
          ) : (
            <MonthlyUsageTable items={items} tab={activeTab} onEdit={canEditLimits ? setEditingItem : undefined} />
          )}
        </CardContent>
      </Card>

      {!isLoading && <MonthlyLimitWatchCard items={warningItems} />}

      {canEditLimits && editingItem && (
        <MonthlyEditModal
          key={editingItem.itemId}
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onSaved={reload}
        />
      )}
    </div>
  )
}
