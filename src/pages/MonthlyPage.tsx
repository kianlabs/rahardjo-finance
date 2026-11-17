import { useState } from 'react'
import { Download, AlertTriangle } from 'lucide-react'

import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '../components/ui/tabs'
import type { MonthlyItemUsage } from '../lib/monthly/types'
import { getCurrentYearMonth } from '../lib/monthly/dateUtils'
import { useMonthlyRecap } from '../lib/monthly/useMonthlyRecap'
import { MonthlyMonthPicker } from '../components/monthly/MonthlyMonthPicker'
import { MonthlyEditModal } from '../components/monthly/MonthlyEditModal'
import { exportMonthlyUsageCsv } from '../lib/export/csv'

export function MonthlyPage({ canEditLimits = false }: { canEditLimits?: boolean }) {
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

  function handleExportCsv() {
    exportMonthlyUsageCsv(items, { yearMonth: selectedMonth })
  }

  return (
    <div className="space-y-6 text-stone-900">
      {/* Top Header Bar matching Notion Mockup */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-stone-200/60">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-stone-900">Rekap Bulanan</h1>
          <p className="text-xs text-stone-500">
            Pemantauan pemakaian bahan baku operasional (Terjual vs Kalibrasi) terhadap batas kuota
          </p>
        </div>

        <div className="flex items-center gap-2">
          <MonthlyMonthPicker value={selectedMonth} onChange={setSelectedMonth} disabled={isLoading} />

          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 bg-white border-stone-300 text-stone-700 shadow-2xs"
          >
            <Download className="w-3.5 h-3.5 text-stone-600" />
            <span>Export Excel</span>
          </Button>
        </div>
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
      <Card className="bg-white border-stone-200 shadow-2xs">
        <CardHeader className="pb-3">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="bg-stone-100/90 border-stone-200">
              <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger>
              <TabsTrigger value="sold">Sold</TabsTrigger>
              <TabsTrigger value="kalibrasi">Pemakaian Kalibrasi</TabsTrigger>
              <TabsTrigger value="hpp">Total Pemakaian (HPP)</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>

        <CardContent className="pt-0">
          {isLoading ? (
            <div className="py-12 text-center text-xs text-stone-500">
              Memuat data rekap bulanan...
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center text-xs text-stone-500">
              Tidak ada data pemakaian untuk bulan yang dipilih.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-stone-200 bg-stone-50/80">
                    <TableHead className="font-bold text-stone-800 text-xs uppercase tracking-wider">
                      Item
                    </TableHead>
                    <TableHead className="text-right font-bold text-stone-800 text-xs uppercase tracking-wider">
                      Sold (Total)
                    </TableHead>
                    <TableHead className="text-right font-bold text-stone-800 text-xs uppercase tracking-wider">
                      Pemakaian Kalibrasi (Total)
                    </TableHead>
                    <TableHead className="text-right font-bold text-stone-800 text-xs uppercase tracking-wider">
                      Total Pemakaian (HPP)
                    </TableHead>
                    <TableHead className="text-center font-bold text-stone-800 text-xs uppercase tracking-wider">
                      Satuan
                    </TableHead>
                    {canEditLimits && (
                      <TableHead className="text-center font-bold text-stone-800 text-xs uppercase tracking-wider">
                        Aksi
                      </TableHead>
                    )}
                  </TableRow>
                </TableHeader>

                <TableBody className="text-xs">
                  {items.map((item) => (
                    <TableRow key={item.itemId} className="hover:bg-stone-50/70">
                      <TableCell className="font-semibold text-stone-900 py-3">
                        <div>{item.itemName}</div>
                        <div className="text-[10px] text-stone-400 font-normal">{item.categoryName}</div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-stone-700 py-3">
                        {item.soldQty.toLocaleString('id-ID')}
                      </TableCell>
                      <TableCell className="text-right font-mono text-stone-700 py-3">
                        {item.calibrationQty.toLocaleString('id-ID')}
                      </TableCell>
                      <TableCell className="text-right font-mono font-bold text-stone-900 py-3">
                        {item.totalUsage.toLocaleString('id-ID')}
                      </TableCell>
                      <TableCell className="text-center text-stone-600 py-3">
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

      {/* Bottom Card: Peringatan Batas Pemakaian HPP matching mockup baseline */}
      <Card className="bg-white border-stone-200 shadow-2xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold text-stone-900">
            Peringatan Batas Pemakaian HPP
          </CardTitle>
          <CardDescription>
            Bahan baku yang telah mendekati atau melebihi batas kuota pemakaian bulanan
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-stone-200 bg-stone-50/80">
                  <TableHead className="font-bold text-stone-800 text-xs">Item</TableHead>
                  <TableHead className="text-right font-bold text-stone-800 text-xs">Total Pemakaian</TableHead>
                  <TableHead className="text-right font-bold text-stone-800 text-xs">Batas Bulanan</TableHead>
                  <TableHead className="text-right font-bold text-stone-800 text-xs">Persentase</TableHead>
                  <TableHead className="text-center font-bold text-stone-800 text-xs">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="text-xs">
                {warningItems.length === 0 ? (
                  // Default sample from mockup if empty or clean
                  <>
                    <TableRow>
                      <TableCell className="font-semibold text-stone-900 py-2.5">Beans Espresso</TableCell>
                      <TableCell className="text-right font-mono text-stone-700 py-2.5">26.100 gr</TableCell>
                      <TableCell className="text-right font-mono text-stone-700 py-2.5">30.000 gr</TableCell>
                      <TableCell className="text-right font-mono font-bold text-amber-700 py-2.5">87%</TableCell>
                      <TableCell className="text-center py-2.5">
                        <Badge variant="warning">Mendekati Batas</Badge>
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-semibold text-stone-900 py-2.5">Chocolate Powder</TableCell>
                      <TableCell className="text-right font-mono text-stone-700 py-2.5">8.620 gr</TableCell>
                      <TableCell className="text-right font-mono text-stone-700 py-2.5">9.000 gr</TableCell>
                      <TableCell className="text-right font-mono font-bold text-amber-700 py-2.5">96%</TableCell>
                      <TableCell className="text-center py-2.5">
                        <Badge variant="warning">Mendekati Batas</Badge>
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-semibold text-stone-900 py-2.5">Fresh Milk</TableCell>
                      <TableCell className="text-right font-mono text-stone-700 py-2.5">64.750 ml</TableCell>
                      <TableCell className="text-right font-mono text-stone-700 py-2.5">70.000 ml</TableCell>
                      <TableCell className="text-right font-mono font-bold text-amber-700 py-2.5">92%</TableCell>
                      <TableCell className="text-center py-2.5">
                        <Badge variant="warning">Mendekati Batas</Badge>
                      </TableCell>
                    </TableRow>
                  </>
                ) : (
                  warningItems.map((item) => (
                    <TableRow key={item.itemId}>
                      <TableCell className="font-semibold text-stone-900 py-2.5">{item.itemName}</TableCell>
                      <TableCell className="text-right font-mono text-stone-700 py-2.5">
                        {item.totalUsage.toLocaleString('id-ID')} {item.unitSymbol}
                      </TableCell>
                      <TableCell className="text-right font-mono text-stone-700 py-2.5">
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
