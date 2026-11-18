import { useMemo } from 'react'
import { DataTable } from '@/components/data-table/DataTable'
import type { MonthlyItemUsage } from '@/lib/monthly/types'
import { buildMonthlyColumns, type MonthlyTab } from './monthlyColumns'

interface MonthlyUsageTableProps {
  items: MonthlyItemUsage[]
  tab: MonthlyTab
  onEdit?: (item: MonthlyItemUsage) => void
}

const ROW_TONE: Partial<Record<MonthlyItemUsage['status'], string>> = {
  OVER_LIMIT: 'bg-danger-soft/50 hover:bg-danger-soft',
  WARNING: 'bg-warning-soft/50 hover:bg-warning-soft',
}

export function MonthlyUsageTable({ items, tab, onEdit }: MonthlyUsageTableProps) {
  const columns = useMemo(() => buildMonthlyColumns(tab, onEdit), [tab, onEdit])

  return (
    <DataTable
      key={tab}
      columns={columns}
      data={items}
      pageSize={20}
      searchPlaceholder="Cari bahan, kode, atau kategori…"
      emptyTitle="Belum ada bahan baku aktif"
      getRowClassName={(row) => ROW_TONE[row.status]}
    />
  )
}
