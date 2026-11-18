import { DataTable } from '@/components/data-table/DataTable'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import type { DailyItemRow } from '@/lib/daily/aggregate'
import { dailyItemColumns } from './dailyItemColumns'

interface DailyItemTableProps {
  items: DailyItemRow[]
  onBack?: () => void
  onSave?: () => void
}

export function DailyItemTable({ items, onBack, onSave }: DailyItemTableProps) {
  const hasActions = Boolean(onBack || onSave)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Rekap bahan harian</CardTitle>
        <CardDescription>
          {items.length === 0
            ? 'Belum ada data bahan baku hari ini'
            : `${items.length} bahan · mutasi stok meja bar dari Shift 1 dan Shift 2`}
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <DataTable
          columns={dailyItemColumns}
          data={items}
          pageSize={20}
          searchPlaceholder="Cari nama atau kode bahan…"
          emptyTitle="Tidak ada data bahan baku untuk tanggal ini"
          getRowClassName={(row) => (row.hasMismatch ? 'bg-warning-soft/60 hover:bg-warning-soft' : undefined)}
        />
      </CardContent>
      <CardFooter className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          Close = Open + Incoming 1 + Incoming 2 − Terjual − Kalibrasi − Rusak
        </p>
        {hasActions && (
          <div className="flex items-center gap-2">
            {onBack && (
              <Button variant="outline" size="sm" onClick={onBack}>
                Kembali
              </Button>
            )}
            {onSave && (
              <Button size="sm" onClick={onSave}>
                Simpan
              </Button>
            )}
          </div>
        )}
      </CardFooter>
    </Card>
  )
}
