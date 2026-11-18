import { CircleDollarSign, Receipt, Wallet } from 'lucide-react'

import { KpiCard } from '@/components/common/KpiCard'
import { Money } from '@/components/common/Money'
import type { PurchaseRow } from '@/lib/finance/api'
import { formatRupiah } from '@/lib/finance/money'

export function PurchaseSummaryCards({ purchases }: { purchases: PurchaseRow[] }) {
  const total = purchases.reduce((sum, row) => sum + row.lineTotal, 0)
  const paid = purchases.reduce((sum, row) => sum + row.paidTotal, 0)
  const outstanding = purchases.reduce((sum, row) => sum + row.outstanding, 0)
  const overpaid = purchases.reduce((sum, row) => sum + row.overpaid, 0)
  const openCount = purchases.filter((row) => row.outstanding > 0).length
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <KpiCard
        label="Total pembelian"
        value={<Money value={total} />}
        icon={Receipt}
        hint={`${purchases.length.toLocaleString('id-ID')} pembelian · bukan HPP`}
      />
      <KpiCard label="Terbayar" value={<Money value={paid} />} icon={Wallet} tone="good" hint="Jumlah semua pembayaran tercatat" />
      <KpiCard
        label="Sisa tagihan"
        value={<Money value={outstanding} />}
        icon={CircleDollarSign}
        tone={outstanding > 0 ? 'warn' : 'neutral'}
        hint={
          overpaid > 0
            ? `${openCount} belum lunas · lebih bayar ${formatRupiah(overpaid)}`
            : `${openCount} pembelian belum lunas`
        }
      />
    </div>
  )
}
