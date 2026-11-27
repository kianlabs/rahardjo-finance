import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { MonthlyDailyMatrix } from '@/lib/monthly/types'

interface MonthlyDailyRecapTableProps {
  matrix: MonthlyDailyMatrix
}

const formatQty = (value: number) => value.toLocaleString('id-ID')
const formatCell = (value: number) => (value > 0 ? formatQty(value) : '–')

export function MonthlyDailyRecapTable({ matrix }: MonthlyDailyRecapTableProps) {
  const [search, setSearch] = useState('')

  const days = useMemo(
    () => Array.from({ length: matrix.daysInMonth }, (_, index) => index + 1),
    [matrix.daysInMonth],
  )

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return matrix.rows
    return matrix.rows.filter(
      (row) =>
        row.itemName.toLowerCase().includes(query) ||
        row.itemCode.toLowerCase().includes(query) ||
        row.categoryName.toLowerCase().includes(query),
    )
  }, [matrix.rows, search])

  return (
    <div className="grid gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari bahan, kode, atau kategori…"
            aria-label="Cari bahan pada rekap harian"
            className="h-11 pl-9 md:h-9"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Setiap kolom tanggal menampilkan Terjual (Sold) hari itu. Kolom TOTAL menjumlahkan hari 1 sampai{' '}
          {matrix.daysInMonth}.
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table className="min-w-max">
          <TableHeader className="bg-muted/50">
            <TableRow className="hover:bg-transparent">
              <TableHead className="sticky left-0 z-20 min-w-44 border-r bg-muted py-2.5">Item</TableHead>
              <TableHead className="py-2.5">Satuan</TableHead>
              {days.map((day) => (
                <TableHead key={day} className="num min-w-12 px-2 py-2.5 text-right">
                  {day}
                </TableHead>
              ))}
              <TableHead className="num min-w-24 border-l bg-muted/80 px-3 py-2.5 text-right font-semibold">
                TOTAL
              </TableHead>
              <TableHead className="num min-w-20 px-2 py-2.5 text-right">Kalibrasi</TableHead>
              <TableHead className="num min-w-20 px-2 py-2.5 text-right">Rusak</TableHead>
              <TableHead className="num min-w-28 border-l bg-muted/80 px-3 py-2.5 text-right font-semibold">
                Total Pemakaian
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRows.map((row) => (
              <TableRow key={row.itemId} className="group">
                <TableCell className="sticky left-0 z-10 min-w-44 border-r bg-card whitespace-normal group-hover:bg-muted">
                  <div className="font-medium leading-snug">{row.itemName}</div>
                  <div className="text-xs text-muted-foreground">{row.categoryName}</div>
                </TableCell>
                <TableCell className="text-muted-foreground">{row.unitSymbol || '-'}</TableCell>
                {row.dailySold.map((sold, idx) => (
                  <TableCell key={idx} className="num px-2 text-right text-muted-foreground">
                    {formatCell(sold)}
                  </TableCell>
                ))}
                <TableCell data-testid="rekap-total-sold" className="num border-l bg-muted/30 px-3 text-right font-semibold">
                  {formatQty(row.totalSold)}
                </TableCell>
                <TableCell className="num px-2 text-right text-muted-foreground">
                  {formatCell(row.calibrationQty)}
                </TableCell>
                <TableCell className="num px-2 text-right text-muted-foreground">
                  {formatCell(row.wasteQty)}
                </TableCell>
                <TableCell data-testid="rekap-total-consumption" className="num border-l bg-muted/30 px-3 text-right font-semibold">
                  {formatQty(row.totalConsumption)}
                </TableCell>
              </TableRow>
            ))}
            {filteredRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={days.length + 6} className="py-8 text-center text-sm text-muted-foreground">
                  Tidak ada bahan yang cocok dengan pencarian.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
