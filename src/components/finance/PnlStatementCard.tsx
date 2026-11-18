import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { PnlView } from '@/lib/finance/calc'
import { formatPercentFromRate } from '@/lib/finance/money'
import { todayIsoDate } from '@/lib/finance/presentation'
import { formatDateIndonesian } from '@/lib/monthly/dateUtils'
import { cn } from '@/lib/utils'
import { buildPnlStatement, type ExpenseLine, type HppMode } from './pnlStatement'
import { PnlStatementTable } from './PnlStatementTable'

interface PnlStatementCardProps {
  pnl: PnlView
  monthLabel: string
  mode: HppMode
  onModeChange: (mode: HppMode) => void
  expenseLines: ExpenseLine[]
  className?: string
}

export function PnlStatementCard({ pnl, monthLabel, mode, onModeChange, expenseLines, className }: PnlStatementCardProps) {
  const statement = buildPnlStatement(pnl, mode)
  const ratesSet = pnl.incentiveRate !== null && pnl.taxRate !== null
  return (
    <Card className={cn('gap-4', className)}>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          Laporan laba rugi
          <Badge variant={mode === 'actual' ? 'good' : 'warn'}>{mode === 'actual' ? 'HPP aktual' : 'Skenario 40%'}</Badge>
        </CardTitle>
        <CardDescription className="num">
          {monthLabel} · per {formatDateIndonesian(todayIsoDate())}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <ToggleGroup
            type="single"
            variant="outline"
            value={mode}
            onValueChange={(value) => value && onModeChange(value as HppMode)}
            aria-label="Pilih dasar HPP"
          >
            <ToggleGroupItem value="actual" className="h-11 px-3 md:h-9">
              HPP aktual
            </ToggleGroupItem>
            <ToggleGroupItem value="scenario" className="h-11 px-3 md:h-9">
              Skenario 40%
            </ToggleGroupItem>
          </ToggleGroup>
          <p className="text-xs text-muted-foreground sm:flex-1">
            {mode === 'actual'
              ? 'Harga perolehan rata-rata tertimbang × jumlah bahan yang benar-benar terpakai.'
              : 'Hanya simulasi: HPP dipatok 40% dari omzet. Bukan angka sebenarnya.'}
          </p>
        </div>
        <div className="overflow-hidden rounded-lg border">
          <PnlStatementTable statement={statement} mode={mode} expenseLines={expenseLines} />
        </div>
      </CardContent>
      <CardFooter className="text-xs text-muted-foreground">
        {ratesSet
          ? `Insentif ${formatPercentFromRate(pnl.incentiveRate ?? 0)} dan pajak ${formatPercentFromRate(pnl.taxRate ?? 0)} dihitung dari laba kotor dan bisa diubah lewat Atur tarif. Laba bersih = laba kotor − biaya operasional − insentif − pajak.`
          : 'Tarif insentif atau pajak belum diatur, jadi laba bersih belum bisa dihitung. Atur lewat tombol Atur tarif.'}
      </CardFooter>
    </Card>
  )
}
