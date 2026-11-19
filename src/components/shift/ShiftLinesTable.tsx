import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { ShiftLineInput } from '@/lib/shift/calc'
import { cn } from '@/lib/utils'
import type { ShiftLineChangeHandler } from './shiftLineFields'
import { ShiftTableRow } from './ShiftTableRow'

const HEADERS = [
  { label: 'Item', sub: 'Nama & satuan', align: 'text-left' },
  { label: 'Stok awal', sub: 'Otomatis dari stok bar', align: 'text-right' },
  { label: 'Masuk 1', sub: 'Dari gudang', align: 'text-right' },
  { label: 'Masuk 2', sub: 'Dari gudang', align: 'text-right' },
  { label: 'Terjual', sub: 'Penjualan', align: 'text-right' },
  { label: 'Kalibrasi', sub: 'Bukan penjualan', align: 'text-right' },
  { label: 'Rusak/Kedaluwarsa', sub: 'Waste', align: 'text-right' },
  { label: 'Alasan', sub: 'Wajib jika rusak', align: 'text-left' },
  { label: 'Stok akhir', sub: 'Dihitung otomatis', align: 'text-right' },
]

interface ShiftLinesTableProps {
  lines: ShiftLineInput[]
  isReadOnly: boolean
  errorsByItem: Record<string, string>
  emptyText: string
  onChangeLine: ShiftLineChangeHandler
}

export function ShiftLinesTable({ lines, isReadOnly, errorsByItem, emptyText, onChangeLine }: ShiftLinesTableProps) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <Table className="min-w-[1080px]">
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            {HEADERS.map((h, i) => (
              <TableHead
                key={h.label}
                className={cn('h-auto py-2.5', h.align, i === 0 && 'sticky left-0 z-20 border-r bg-muted')}
              >
                <div>{h.label}</div>
                <div className="text-xs font-normal text-muted-foreground">{h.sub}</div>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {lines.map((line) => (
            <ShiftTableRow
              key={line.item_id}
              line={line}
              isReadOnly={isReadOnly}
              error={errorsByItem[line.item_id]}
              onChange={onChangeLine}
            />
          ))}
          {lines.length === 0 && (
            <TableRow>
              <TableCell colSpan={HEADERS.length} className="py-8 text-center text-sm text-muted-foreground">
                {emptyText}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  )
}
