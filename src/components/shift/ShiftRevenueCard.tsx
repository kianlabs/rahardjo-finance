import { Banknote, CreditCard, Loader2, Receipt, Save, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { formatRupiah } from '@/lib/daily/revenue'
import { RevenueAmountField } from './RevenueAmountField'
import { ShiftRevenueHeader } from './ShiftRevenueHeader'
import { ShiftRevenueLockedNotice } from './ShiftRevenueLockedNotice'
import { useShiftRevenueForm } from './useShiftRevenueForm'

interface ShiftRevenueCardProps {
  reportId?: string
  isDraft: boolean
  isOwner: boolean
  revenueEntered: boolean
  onRevenueSaved: () => void
}

export function ShiftRevenueCard({ reportId, isDraft, isOwner, revenueEntered, onRevenueSaved }: ShiftRevenueCardProps) {
  const form = useShiftRevenueForm(reportId, onRevenueSaved)
  if (!isDraft || !isOwner) return <ShiftRevenueLockedNotice />

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Wallet className="size-4 text-muted-foreground" aria-hidden="true" />
          Setoran omzet shift
        </CardTitle>
        <CardDescription>
          Diisi oleh barista yang bertugas, terpisah dari pemakaian stok. Setelah laporan dikirim, nominal hanya terlihat
          oleh Admin.
        </CardDescription>
        <CardAction>
          <ShiftRevenueHeader revenueEntered={revenueEntered} />
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-4">
        <ToggleGroup
          type="single"
          variant="outline"
          value={form.isDirectMode ? 'total' : 'split'}
          onValueChange={(v) => v && form.changeMode(v === 'total')}
          aria-label="Metode input omzet"
          className="w-full sm:w-fit"
        >
          <ToggleGroupItem value="split" className="h-11 flex-1 md:h-9">
            Tunai + non-tunai
          </ToggleGroupItem>
          <ToggleGroupItem value="total" className="h-11 flex-1 md:h-9">
            Total dari POS
          </ToggleGroupItem>
        </ToggleGroup>

        {form.isDirectMode ? (
          <RevenueAmountField
            id="direct-omzet"
            label="Total omzet (sesuai laporan POS)"
            icon={<Receipt />}
            helper="Masukkan total penjualan shift ini dari POS."
            value={form.directTotalRaw}
            placeholder="Contoh: 1.500.000"
            onValueChange={form.handleDirectChange}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <RevenueAmountField
              id="omzet-cash"
              label="Tunai (laci kasir)"
              icon={<Banknote />}
              helper="Uang kertas dan koin hasil penjualan."
              value={form.cashRaw}
              onValueChange={form.handleCashChange}
            />
            <RevenueAmountField
              id="omzet-non-cash"
              label="Non-tunai (QRIS & EDC)"
              icon={<CreditCard />}
              helper="Total settlement QRIS, kartu debit, dan transfer."
              value={form.nonCashRaw}
              onValueChange={form.handleNonCashChange}
            />
          </div>
        )}

        <div className="flex flex-col gap-3 rounded-lg border bg-muted/50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid gap-0.5" aria-live="polite">
            <span className="text-xs text-muted-foreground">Total setoran shift</span>
            <span className="num text-2xl font-semibold tracking-tight">{formatRupiah(form.activeTotal)}</span>
            {!form.isDirectMode && (form.cashAmount > 0 || form.nonCashAmount > 0) && (
              <span className="num text-xs text-muted-foreground">
                Tunai {formatRupiah(form.cashAmount)} + non-tunai {formatRupiah(form.nonCashAmount)}
              </span>
            )}
          </div>
          <Button
            type="button"
            onClick={() => void form.handleSave()}
            disabled={form.isSaving || form.activeTotal <= 0}
          >
            {form.isSaving ? <Loader2 className="animate-spin" /> : <Save />}
            {revenueEntered ? 'Perbarui setoran omzet' : 'Simpan setoran omzet'}
          </Button>
        </div>

        {form.error && <p className="text-sm text-danger-foreground" role="alert">{form.error}</p>}
        {form.successMsg && <p className="text-sm text-success-foreground" role="status">{form.successMsg}</p>}
      </CardContent>
    </Card>
  )
}
