import { ShiftTableRow } from './ShiftTableRow'
import type { ShiftLineInput } from '../../lib/shift/calc'

interface ShiftTableProps {
  lines: ShiftLineInput[]
  isReadOnly: boolean
  errorsByItem: Record<string, string>
  onChangeLine: (itemId: string, field: keyof ShiftLineInput, value: number | string) => void
}

const TABLE_HEADERS = [
  { label: 'Item & Satuan', align: 'text-left' },
  { label: 'Stok Awal', align: 'text-right' },
  { label: 'Masuk 1', align: 'text-right' },
  { label: 'Masuk 2', align: 'text-right' },
  { label: 'Terjual', align: 'text-right' },
  { label: 'Kalibrasi', align: 'text-right' },
  { label: 'Rusak', align: 'text-right' },
  { label: 'Alasan Rusak/Kedaluwarsa', align: 'text-left' },
  { label: 'Stok Akhir', align: 'text-right' },
]

export function ShiftTable({ lines, isReadOnly, errorsByItem, onChangeLine }: ShiftTableProps) {
  if (lines.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-coffee-600 bg-cream-50 rounded-xl border border-cream-200">
        Belum ada item untuk laporan shift ini.
      </div>
    )
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-cream-200 bg-cream-50">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-cream-200 bg-cream-100 text-coffee-800 text-[11px] uppercase tracking-wider font-semibold">
            {TABLE_HEADERS.map((h) => (
              <th key={h.label} className={`py-3 px-3 ${h.align}`}>
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-cream-100">
          {lines.map((line) => (
            <ShiftTableRow
              key={line.item_id}
              line={line}
              isReadOnly={isReadOnly}
              error={errorsByItem[line.item_id]}
              onChange={onChangeLine}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}
