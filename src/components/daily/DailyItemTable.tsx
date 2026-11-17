import { Button } from '../ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import { Plus } from 'lucide-react'
import type { DailyItemRow } from '../../lib/daily/aggregate'

interface DailyItemTableProps {
  items: DailyItemRow[]
  onBack?: () => void
  onSave?: () => void
}

export function DailyItemTable({ items, onBack, onSave }: DailyItemTableProps) {
  return (
    <Card className="bg-white border-stone-200 shadow-2xs">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <div>
          <CardTitle className="text-base font-bold text-stone-900">
            Daily Beverage Inventory
          </CardTitle>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            className="flex items-center gap-1.5 bg-[#2B1E16] text-[#FAF7F2] hover:bg-[#3E2C20]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Item</span>
          </Button>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-stone-200 bg-stone-50/80">
                <TableHead className="w-10 text-center font-bold text-stone-700 text-xs">No</TableHead>
                <TableHead className="font-bold text-stone-700 text-xs">Item</TableHead>
                <TableHead className="text-center font-bold text-stone-700 text-xs">Satuan</TableHead>
                <TableHead className="text-right font-bold text-stone-700 text-xs">Open</TableHead>
                <TableHead className="text-right font-bold text-stone-700 text-xs">Incoming 1</TableHead>
                <TableHead className="text-right font-bold text-stone-700 text-xs">Incoming 2</TableHead>
                <TableHead className="text-right font-bold text-stone-700 text-xs">Sold</TableHead>
                <TableHead className="text-right font-bold text-stone-700 text-xs">Pemakaian Kalibrasi</TableHead>
                <TableHead className="text-right font-bold text-stone-700 text-xs">Close</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="text-xs">
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-stone-400">
                    Tidak ada data bahan baku untuk tanggal ini.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((row, index) => (
                  <TableRow key={row.itemId} className="hover:bg-stone-50/60">
                    <TableCell className="text-center font-medium text-stone-500 py-3">
                      {index + 1}
                    </TableCell>
                    <TableCell className="font-semibold text-stone-900 py-3">
                      <div>{row.itemName}</div>
                      <div className="text-[10px] text-stone-400 font-mono font-normal">
                        {row.itemCode}
                      </div>
                    </TableCell>
                    <TableCell className="text-center text-stone-600 py-3">
                      {row.unitSymbol || '—'}
                    </TableCell>
                    <TableCell className="text-right font-mono text-stone-800 py-3">
                      {row.openingQty}
                    </TableCell>
                    <TableCell className="text-right font-mono text-stone-800 py-3">
                      {row.incoming1Qty || '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono text-stone-800 py-3">
                      {row.incoming2Qty || '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono text-stone-800 py-3">
                      {row.soldQty || '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono text-stone-800 py-3">
                      {row.calibrationQty || '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold text-stone-900 py-3">
                      {row.closingQty}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Mockup baseline formula note & Action buttons */}
        <div className="mt-4 pt-4 border-t border-stone-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-stone-500 font-mono text-[11px]">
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
