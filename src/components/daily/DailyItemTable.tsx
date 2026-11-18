import { Button } from '../ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import type { DailyItemRow } from '../../lib/daily/aggregate'

interface DailyItemTableProps {
  items: DailyItemRow[]
  onBack?: () => void
  onSave?: () => void
}

export function DailyItemTable({ items, onBack, onSave }: DailyItemTableProps) {
  const totalSold = items.reduce((sum, row) => sum + row.soldQty, 0)
  const totalCalibration = items.reduce((sum, row) => sum + row.calibrationQty, 0)
  return (
    <Card className="bg-white border-neutral-200 shadow-2xs">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 gap-2">
        <div>
          <CardTitle className="text-base font-bold text-coffee-950">
            {items.length === 0
              ? 'Belum ada data bahan baku hari ini'
              : `Rekap bahan harian — ${items.length} bahan · terjual ${totalSold.toLocaleString('id-ID')} · kalibrasi ${totalCalibration.toLocaleString('id-ID')}`}
          </CardTitle>
          <p className="text-xs text-coffee-600 mt-0.5">
            Ringkasan mutasi stok meja bar dari Shift 1 dan Shift 2
          </p>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-neutral-200 bg-white/80">
                <TableHead className="w-10 text-center font-bold text-coffee-800 text-xs">No</TableHead>
                <TableHead className="font-bold text-coffee-800 text-xs">Item</TableHead>
                <TableHead className="text-center font-bold text-coffee-800 text-xs">Satuan</TableHead>
                <TableHead className="text-right font-bold text-coffee-800 text-xs">Open</TableHead>
                <TableHead className="text-right font-bold text-coffee-800 text-xs">Incoming 1</TableHead>
                <TableHead className="text-right font-bold text-coffee-800 text-xs">Incoming 2</TableHead>
                <TableHead className="text-right font-bold text-coffee-800 text-xs">Sold</TableHead>
                <TableHead className="text-right font-bold text-coffee-800 text-xs">Pemakaian Kalibrasi</TableHead>
                <TableHead className="text-right font-bold text-coffee-800 text-xs">Close</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="text-xs">
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-coffee-500">
                    Tidak ada data bahan baku untuk tanggal ini.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((row, index) => (
                  <TableRow key={row.itemId} className="hover:bg-neutral-100/60">
                    <TableCell className="text-center font-medium text-coffee-600 py-3">
                      {index + 1}
                    </TableCell>
                    <TableCell className="font-semibold text-coffee-950 py-3">
                      <div>{row.itemName}</div>
                      <div className="text-[10px] text-coffee-500 font-mono font-normal">
                        {row.itemCode}
                      </div>
                    </TableCell>
                    <TableCell className="text-center text-coffee-700 py-3">
                      {row.unitSymbol || '—'}
                    </TableCell>
                    <TableCell className="text-right font-mono text-coffee-900 py-3">
                      {row.openingQty}
                    </TableCell>
                    <TableCell className="text-right font-mono text-coffee-900 py-3">
                      {row.incoming1Qty || '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono text-coffee-900 py-3">
                      {row.incoming2Qty || '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono text-coffee-900 py-3">
                      {row.soldQty || '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono text-coffee-900 py-3">
                      {row.calibrationQty || '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold text-coffee-950 py-3">
                      {row.closingQty}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Mockup baseline formula note & Action buttons */}
        <div className="mt-4 pt-4 border-t border-neutral-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-coffee-600 font-mono text-[11px]">
            Close = Open + Incoming 1 + Incoming 2 - Sold - Pemakaian Kalibrasi
          </div>

          <div className="flex items-center gap-2">
            {onBack && (
              <Button variant="outline" size="sm" onClick={onBack}>
                Kembali
              </Button>
            )}
            <Button
              size="sm"
              onClick={onSave}
              className="bg-[#2B1E16] text-[#FAF7F2] hover:bg-[#3E2C20]"
            >
              Simpan
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
