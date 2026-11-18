import { useState } from 'react'
import { Download, AlertTriangle } from 'lucide-react'

import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { EmptyState } from '../components/ui/states'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '../components/ui/tabs'
import type { MonthlyItemUsage } from '../lib/monthly/types'
import { formatMonthIndonesian, getCurrentYearMonth } from '../lib/monthly/dateUtils'
import type { PageId } from '../types/navigation'
import { useMonthlyRecap } from '../lib/monthly/useMonthlyRecap'
import { MonthlyMonthPicker } from '../components/monthly/MonthlyMonthPicker'
import { MonthlyEditModal } from '../components/monthly/MonthlyEditModal'
import { exportMonthlyUsageCsv } from '../lib/export/csv'

export function MonthlyPage({
  canEditLimits = false,
  onNavigate,
}: {
  canEditLimits?: boolean
  onNavigate?: (page: PageId) => void
}) {
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentYearMonth())
  const [editingItem, setEditingItem] = useState<MonthlyItemUsage | null>(null)
  const [activeTab, setActiveTab] = useState('ringkasan')
  const { items, isLoading, error, reload } = useMonthlyRecap(selectedMonth)

  // Filter items approaching or exceeding limits for the bottom card
  const warningItems = items.filter(
    (item) =>
      item.status === 'WARNING' ||
      item.status === 'OVER_LIMIT' ||
      (item.percentageOfLimit !== null && item.percentageOfLimit >= 80)
  )

  // Tab aktif memfilter kolom yang ditampilkan — sumber data tetap satu (items).
  const showSold = activeTab === 'ringkasan' || activeTab === 'sold'
  const showCalibration = activeTab === 'ringkasan' || activeTab === 'kalibrasi'
  const showHpp = activeTab === 'ringkasan' || activeTab === 'hpp'

  function handleExportCsv() {
    exportMonthlyUsageCsv(items, { yearMonth: selectedMonth })
  }

  return (
    <div className="space-y-6 text-coffee-950">
      {/* Toolbar — judul halaman sudah ada di Header layout */}
      <div className="flex items-center justify-end gap-2 pb-2 border-b border-neutral-200">
        <MonthlyMonthPicker value={selectedMonth} onChange={setSelectedMonth} disabled={isLoading} />

        <Button
          variant="outline"
          size="sm"
          onClick={handleExportCsv}
          className="flex items-center gap-1.5 bg-white border-neutral-200 text-coffee-800 shadow-2xs"
        >
          <Download className="w-3.5 h-3.5 text-coffee-700" />
          <span>Export Excel</span>
        </Button>
      </div>

      {error && (
        <Card className="p-4 bg-red-50 border-red-200 text-red-800">
          <div className="flex items-center gap-2 text-xs">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        </Card>
      )}

      {/* Main Table Card with Tabs */}
      <Card className="bg-white border-neutral-200 shadow-2xs">
        <CardHeader className="pb-3">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="bg-white/90 border-neutral-200">
              <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger>
              <TabsTrigger value="sold">Sold</TabsTrigger>
              <TabsTrigger value="kalibrasi">Pemakaian Kalibrasi</TabsTrigger>
              <TabsTrigger value="hpp">Total Pemakaian (HPP)</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>

        <CardContent className="pt-0">
          {!isLoading && items.length > 0 && (
            <p className="text-xs text-coffee-600 pb-3">
              {items.length} bahan tercatat pada {formatMonthIndonesian(selectedMonth)} · total pemakaian
              dari laporan shift bulan ini.
            </p>
          )}
          {isLoading ? (
            <div className="py-12 text-center text-xs text-coffee-600">
              Memuat data rekap bulanan...
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              title="Belum ada data pemakaian bulan ini"
              description="Belum ada laporan shift yang tercatat untuk bulan yang dipilih."
              actionLabel="Buka Laporan Shift"
              onAction={() => onNavigate?.('shift')}
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-neutral-200 bg-white/80">
                    <TableHead className="font-bold text-coffee-900 text-xs uppercase tracking-wider">
                      Item
                    </TableHead>
                    {showSold && (
                      <TableHead className="text-right font-bold text-coffee-900 text-xs uppercase tracking-wider">
                        Sold (Total)
                      </TableHead>
                    )}
                    {showCalibration && (
                      <TableHead className="text-right font-bold text-coffee-900 text-xs uppercase tracking-wider">
                        Pemakaian Kalibrasi (Total)
                      </TableHead>
                    )}
                    {showHpp && (
                      <TableHead className="text-right font-bold text-coffee-900 text-xs uppercase tracking-wider">
                        Total Pemakaian (HPP)
                      </TableHead>
                    )}
                    <TableHead className="text-center font-bold text-coffee-900 text-xs uppercase tracking-wider">
                      Satuan
                    </TableHead>
                    {canEditLimits && (
                      <TableHead className="text-center font-bold text-coffee-900 text-xs uppercase tracking-wider">
                        Aksi
                      </TableHead>
                    )}
                  </TableRow>
                </TableHeader>

                <TableBody className="text-xs">
                  {items.map((item) => (
                    <TableRow key={item.itemId} className="hover:bg-neutral-100/60">
                      <TableCell className="font-semibold text-coffee-950 py-3">
                        <div>{item.itemName}</div>
                        <div className="text-[10px] text-coffee-500 font-normal">{item.categoryName}</div>
                      </TableCell>
                      {showSold && (
                        <TableCell className="text-right font-mono text-coffee-800 py-3">
                          {item.soldQty.toLocaleString('id-ID')}
                        </TableCell>
                      )}
                      {showCalibration && (
                        <TableCell className="text-right font-mono text-coffee-800 py-3">
                          {item.calibrationQty.toLocaleString('id-ID')}
                        </TableCell>
                      )}
                      {showHpp && (
                        <TableCell className="text-right font-mono font-bold text-coffee-950 py-3">
                          {item.totalUsage.toLocaleString('id-ID')}
                        </TableCell>
                      )}
                      <TableCell className="text-center text-coffee-700 py-3">
                        {item.unitSymbol || '-'}
                      </TableCell>
                      {canEditLimits && (
                        <TableCell className="text-center py-3">
                          <button
                            type="button"
                            onClick={() => setEditingItem(item)}
                            className="text-[11px] font-semibold text-amber-800 hover:text-amber-950 underline cursor-pointer"
                          >
                            Atur Batas
                          </button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bottom Card: Peringatan Batas Pemakaian HPP — sumber data sama (items) */}
      <Card className="bg-white border-neutral-200 shadow-2xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold text-coffee-950">
            {warningItems.length === 0
              ? 'Tidak ada bahan yang mendekati batas kuota'
              : `Peringatan Batas Pemakaian HPP — ${warningItems.length} bahan mendekati atau melebihi batas`}
          </CardTitle>
          <CardDescription>
            Bahan baku yang telah mendekati atau melebihi batas kuota pemakaian bulanan
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-neutral-200 bg-white/80">
                  <TableHead className="font-bold text-coffee-900 text-xs">Item</TableHead>
                  <TableHead className="text-right font-bold text-coffee-900 text-xs">Total Pemakaian</TableHead>
                  <TableHead className="text-right font-bold text-coffee-900 text-xs">Batas Bulanan</TableHead>
                  <TableHead className="text-right font-bold text-coffee-900 text-xs">Persentase</TableHead>
                  <TableHead className="text-center font-bold text-coffee-900 text-xs">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="text-xs">
                {warningItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-8 text-center text-coffee-600">
                      Belum ada bahan yang mendekati atau melebihi batas kuota bulan ini.
                    </TableCell>
                  </TableRow>
                ) : (
                  warningItems.map((item) => (
                    <TableRow key={item.itemId}>
                      <TableCell className="font-semibold text-coffee-950 py-2.5">{item.itemName}</TableCell>
                      <TableCell className="text-right font-mono text-coffee-800 py-2.5">
                        {item.totalUsage.toLocaleString('id-ID')} {item.unitSymbol}
                      </TableCell>
                      <TableCell className="text-right font-mono text-coffee-800 py-2.5">
                        {item.monthlyUsageLimit ? `${item.monthlyUsageLimit.toLocaleString('id-ID')} ${item.unitSymbol}` : '-'}
                      </TableCell>
                      <TableCell className="text-right font-mono font-bold text-amber-700 py-2.5">
                        {item.percentageOfLimit !== null ? `${item.percentageOfLimit.toFixed(1)}%` : '-'}
                      </TableCell>
                      <TableCell className="text-center py-2.5">
                        <Badge variant={item.status === 'OVER_LIMIT' ? 'destructive' : 'warning'}>
                          {item.status === 'OVER_LIMIT' ? 'Melebihi Batas' : 'Mendekati Batas'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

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
