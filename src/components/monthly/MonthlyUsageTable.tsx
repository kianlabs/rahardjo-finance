import type { MonthlyItemUsage } from '../../lib/monthly/types'
import { MonthlyUsageRow } from './MonthlyUsageRow'

interface MonthlyUsageTableProps {
  items: MonthlyItemUsage[]
  onEdit?: (item: MonthlyItemUsage) => void
}

export function MonthlyUsageTable({ items, onEdit }: MonthlyUsageTableProps) {
  if (items.length === 0) {
    return (
      <div className="py-12 text-center text-xs text-coffee-600 bg-cream-50 border border-cream-200 rounded-xl">
        Belum ada bahan baku aktif yang ditemukan.
      </div>
    )
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-cream-200 bg-cream-50 shadow-xs">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-cream-200 bg-cream-100/60 text-[11px] font-semibold uppercase tracking-wider text-coffee-700">
            <th className="py-3 px-3">Bahan Baku</th>
            <th className="py-3 px-3">Kategori</th>
            <th className="py-3 px-3 text-right">Terjual</th>
            <th className="py-3 px-3 text-right">Kalibrasi</th>
            <th className="py-3 px-3 text-right">Rusak</th>
            <th className="py-3 px-3 text-right text-coffee-950 font-bold whitespace-nowrap">
              Pemakaian (Terjual + Kalibrasi)
            </th>
            <th className="py-3 px-3 text-right">Batas Bulanan</th>
            <th className="py-3 px-3 text-right">Ambang Peringatan</th>
            <th className="py-3 px-3 text-right">% Batas</th>
            <th className="py-3 px-3 text-center">Status</th>
            {onEdit && <th className="py-3 px-3 text-center">Aksi</th>}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <MonthlyUsageRow key={item.itemId} item={item} onEdit={onEdit} />
          ))}
        </tbody>
      </table>
    </div>
  )
}
