import { useMemo } from 'react'

import { DataTable } from '@/components/data-table/DataTable'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { PnlView } from '@/lib/finance/calc'
import { buildHppItemColumns } from './hppItemColumns'

export function HppItemsCard({ pnl, className }: { pnl: PnlView; className?: string }) {
  const columns = useMemo(() => buildHppItemColumns(pnl.actualHpp), [pnl.actualHpp])
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>HPP per item</CardTitle>
        <CardDescription>
          Konsumsi × biaya perolehan rata-rata tertimbang dari penerimaan berstatus POSTED. Tidak diketik manual.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DataTable
          columns={columns}
          data={pnl.items}
          searchPlaceholder="Cari item…"
          initialSorting={[{ id: 'actualHpp', desc: true }]}
          emptyTitle="Belum ada konsumsi bahan"
          emptyDescription="Item muncul setelah ada konsumsi posted bulan ini."
        />
      </CardContent>
    </Card>
  )
}
