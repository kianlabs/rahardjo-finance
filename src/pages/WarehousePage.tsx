import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Boxes, ClipboardCheck, PackagePlus } from 'lucide-react'

import { ReceiptPanel } from '@/components/warehouse/receiptPanel'
import { StocktakePanel } from '@/components/warehouse/StocktakePanel'
import { warehouseKeys } from '@/components/warehouse/useWarehouseStock'
import { WarehouseStockLedgerTab } from '@/components/warehouse/WarehouseStockLedgerTab'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { dashboardKeys } from '@/queries/dashboard'
import { financeKeys } from '@/queries/finance'

export interface WarehousePageProps {
  showCosts?: boolean
}

export function WarehousePage({ showCosts = true }: WarehousePageProps) {
  const queryClient = useQueryClient()
  const handlePosted = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: warehouseKeys.all })
    void queryClient.invalidateQueries({ queryKey: financeKeys.all })
    void queryClient.invalidateQueries({ queryKey: dashboardKeys.summary })
  }, [queryClient])

  return (
    <Tabs defaultValue="stock" className="gap-4 md:gap-6">
      <TabsList className="h-11 w-full justify-start overflow-x-auto sm:w-fit md:h-9">
        <TabsTrigger value="stock" className="px-3">
          <Boxes />
          Stok Gudang
        </TabsTrigger>
        <TabsTrigger value="receipts" className="px-3">
          <PackagePlus />
          Penerimaan barang
        </TabsTrigger>
        <TabsTrigger value="stocktake" className="px-3">
          <ClipboardCheck />
          Stock opname
        </TabsTrigger>
      </TabsList>
      <TabsContent value="stock">
        <WarehouseStockLedgerTab />
      </TabsContent>
      <TabsContent value="receipts">
        <ReceiptPanel showCosts={showCosts} onPosted={handlePosted} />
      </TabsContent>
      <TabsContent value="stocktake">
        <StocktakePanel showCosts={showCosts} onPosted={handlePosted} />
      </TabsContent>
    </Tabs>
  )
}
