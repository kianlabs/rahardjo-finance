import { DonutChart } from '@/components/charts/DonutChart'
import { ChartCard } from '@/components/charts/ChartCard'
import type { DashboardStockSlice } from '@/lib/dashboard/summary'

export function StockStatusCard({ stock }: { stock: DashboardStockSlice }) {
  const slices = [
    { key: 'safe', label: 'Aman', value: stock.safeCount, color: 'var(--success)' },
    { key: 'restock', label: 'Perlu restock', value: stock.needRestockCount, color: 'var(--warning)' },
    { key: 'empty', label: 'Habis', value: stock.outOfStockCount, color: 'var(--danger)' },
  ]

  return (
    <ChartCard
      title="Status stok bahan"
      description="Gabungan gudang utama dan meja bar"
      isEmpty={stock.totalItems === 0}
      emptyTitle="Belum ada item stok"
      emptyDescription="Tambah item di Master Data, lalu catat penerimaan barang."
    >
      <DonutChart
        slices={slices}
        centerValue={stock.totalItems.toLocaleString('id-ID')}
        centerLabel="item"
        formatValue={(v) => `${v.toLocaleString('id-ID')} item`}
      />
    </ChartCard>
  )
}
