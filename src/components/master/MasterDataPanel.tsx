import { useCallback, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeftRight, Info, Package, Ruler, Tags, Truck } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/states'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { setItemActive, setVendorActive } from '@/lib/master/data'
import { financeKeys } from '@/queries/finance'
import { CategoryTab } from './CategoryTab'
import { ConversionTab } from './ConversionTab'
import { ImportButton } from './import/ImportButton'
import { ItemTab } from './ItemTab'
import { UnitTab } from './UnitTab'
import { useMasterCatalog, type RunMasterAction } from './useMasterCatalog'
import { VendorTab } from './VendorTab'

const TABS = [
  { value: 'items', label: 'Item', icon: Package },
  { value: 'categories', label: 'Kategori', icon: Tags },
  { value: 'units', label: 'Satuan', icon: Ruler },
  { value: 'vendors', label: 'Vendor', icon: Truck },
  { value: 'conversions', label: 'Konversi', icon: ArrowLeftRight },
] as const

// Batas edit per section (doc 03 + keputusan Kyan 2026-11-18):
// - Barista + Admin boleh edit Kategori, Satuan, Vendor, Item (betulkan salah
//   ketik). RLS + trigger DB membatasi kolom keuangan untuk barista.
// - Konversi satuan TETAP Admin-only (doc 03: Finance/ADMIN-controlled).
// - Harga acuan + batas pemakaian item TETAP Admin-only (kolom keuangan).
export function MasterDataPanel({ isAdmin = false }: { isAdmin?: boolean }) {
  const queryClient = useQueryClient()
  const { catalog, loading, error, setError, busy, run, reload } = useMasterCatalog(isAdmin)
  const [actionError, setActionError] = useState<string | null>(null)

  const handleImported = useCallback(async () => {
    void queryClient.invalidateQueries({ queryKey: financeKeys.monthlyPurchaseItems() })
    await reload()
  }, [queryClient, reload])

  const canEditBasic = true
  const canEditConversion = isAdmin

  // Mirrors the old panel: every new action clears the previous message.
  const runAction: RunMasterAction = useCallback(
    (action, success) => {
      setActionError(null)
      return run(action, success)
    },
    [run],
  )
  const toggleVendor = useCallback(
    async (id: string, isActive: boolean) => {
      setActionError(await run(() => setVendorActive(id, isActive), 'Status vendor diperbarui.'))
    },
    [run],
  )
  const toggleItem = useCallback(
    async (id: string, isActive: boolean) => {
      setActionError(await run(() => setItemActive(id, isActive), 'Status item diperbarui.'))
    },
    [run],
  )

  if (!catalog && loading) return <Skeleton className="h-96 rounded-xl" />
  if (!catalog) return <ErrorState message={error ?? 'Gagal memuat master data.'} onRetry={() => void reload()} />

  const panelError = actionError ?? error

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-3xl text-sm text-muted-foreground">
          Kategori, satuan, vendor, dan item bisa diedit untuk membetulkan salah ketik. Konversi satuan dan batas
          pemakaian hanya diubah Admin. Data ini yang dipakai gudang dan penerimaan.
        </p>
        {isAdmin && <ImportButton catalog={catalog} onImported={handleImported} />}
      </div>
      {!isAdmin && (
        <Alert>
          <Info />
          <AlertDescription>
            Barista dapat mengedit kategori, satuan, vendor, dan item. Konversi satuan, harga acuan, dan batas pemakaian
            hanya diubah Admin.
          </AlertDescription>
        </Alert>
      )}
      {panelError && (
        <ErrorState
          message={panelError}
          onRetry={() => {
            setActionError(null)
            setError(null)
            void reload()
          }}
        />
      )}

      <Tabs defaultValue="items" className="gap-4 md:gap-6">
        <TabsList className="h-11 w-full justify-start overflow-x-auto sm:w-fit md:h-9">
          {TABS.map(({ value, label, icon: Icon }) => (
            <TabsTrigger key={value} value={value} className="px-3">
              <Icon />
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="items">
          <ItemTab catalog={catalog} busy={busy} canEdit={canEditBasic} isAdmin={isAdmin} run={runAction} onToggle={toggleItem} />
        </TabsContent>
        <TabsContent value="categories">
          <CategoryTab categories={catalog.categories} busy={busy} canEdit={canEditBasic} canDelete={isAdmin} run={runAction} />
        </TabsContent>
        <TabsContent value="units">
          <UnitTab units={catalog.units} busy={busy} canEdit={canEditBasic} run={runAction} />
        </TabsContent>
        <TabsContent value="vendors">
          <VendorTab vendors={catalog.vendors} busy={busy} canEdit={canEditBasic} run={runAction} onToggle={toggleVendor} />
        </TabsContent>
        <TabsContent value="conversions">
          <ConversionTab catalog={catalog} busy={busy} canEdit={canEditConversion} run={runAction} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
