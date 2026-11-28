import { useEffect, useMemo, useState } from 'react'
import { Info, Plus } from 'lucide-react'
import { toast } from 'sonner'

import { DataTable } from '@/components/data-table/DataTable'
import { buildPurchaseColumns } from '@/components/finance/purchaseColumns'
import { PurchaseCreateSheet } from '@/components/finance/PurchaseCreateSheet'
import { PurchasePaymentDialog } from '@/components/finance/PurchasePaymentDialog'
import { PurchaseSummaryCards } from '@/components/finance/PurchaseSummaryCards'
import { useInvalidateFinance } from '@/components/finance/useInvalidateFinance'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ErrorState, Skeleton } from '@/components/ui/states'
import {
  listPurchaseOptions,
  listPurchases,
  updatePurchaseStatus,
  type NamedOption,
  type PurchaseRow,
} from '@/lib/finance/api'
import { financeListEmpty } from '@/lib/finance/gaps'

export function PurchasePage() {
  const [vendors, setVendors] = useState<NamedOption[]>([])
  const [items, setItems] = useState<NamedOption[]>([])
  const [purchases, setPurchases] = useState<PurchaseRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)
  const [paymentId, setPaymentId] = useState<string | null>(null)
  const invalidateFinance = useInvalidateFinance()

  useEffect(() => {
    let cancelled = false
    async function load() {
      setIsLoading(true)
      const [optionsResult, purchaseResult] = await Promise.all([listPurchaseOptions(), listPurchases()])
      if (cancelled) return
      setVendors(optionsResult.data?.vendors ?? [])
      setItems(optionsResult.data?.items ?? [])
      setPurchases(purchaseResult.data ?? [])
      setError(optionsResult.error || purchaseResult.error)
      setIsLoading(false)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  function handleChanged() {
    setReloadKey((value) => value + 1)
    invalidateFinance()
  }

  const columns = useMemo(
    () =>
      buildPurchaseColumns({
        onOpenPayment: (purchase) => setPaymentId(purchase.id),
        onStatusChange: async (purchaseId, status) => {
          const result = await updatePurchaseStatus(purchaseId, status)
          if (!result.success) {
            toast.error(result.error || 'Status pembelian gagal diubah.')
            return
          }
          toast.success('Status pembelian diperbarui')
          setReloadKey((value) => value + 1)
          invalidateFinance()
        },
      }),
    [invalidateFinance],
  )

  const missingMaster = !isLoading && (vendors.length === 0 || items.length === 0)
  const paymentTarget = purchases.find((purchase) => purchase.id === paymentId) ?? null
  const empty = financeListEmpty.purchases

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <p className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground sm:text-sm">
        <Info className="size-4 shrink-0 text-primary" />
        <span>
          <strong className="font-medium text-foreground">Pembelian</strong> mencatat Purchase Order (PO) &amp; pelunasan pembayaran vendor — tidak otomatis menambah stok gudang atau HPP (gunakan menu Belanja Bulanan untuk budget &amp; realisasi bahan baku).
        </span>
      </p>
      {error && <ErrorState message={error} onRetry={() => setReloadKey((value) => value + 1)} />}
      {isLoading && purchases.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : (
        <PurchaseSummaryCards purchases={purchases} />
      )}
      <Card>
        <CardHeader>
          <CardTitle>Daftar pembelian</CardTitle>
          <CardDescription>
            Pembelian bukan HPP dan tidak menambah stok. Stok bertambah lewat penerimaan barang di Gudang.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading && purchases.length === 0 ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <DataTable
              columns={columns}
              data={purchases}
              searchPlaceholder="Cari vendor…"
              initialSorting={[{ id: 'purchasedOn', desc: true }]}
              emptyTitle={empty.title}
              emptyDescription={empty.detail}
              toolbar={
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus />
                  Pembelian baru
                </Button>
              }
            />
          )}
        </CardContent>
      </Card>
      <PurchaseCreateSheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        vendors={vendors}
        items={items}
        missingMaster={missingMaster}
        onCreated={() => {
          setCreateOpen(false)
          handleChanged()
        }}
      />
      <PurchasePaymentDialog
        purchase={paymentTarget}
        onOpenChange={(open) => !open && setPaymentId(null)}
        onPaid={() => {
          setPaymentId(null)
          handleChanged()
        }}
      />
    </div>
  )
}
