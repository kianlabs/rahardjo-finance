import { ClipboardCheck, PackagePlus, Boxes } from 'lucide-react'

import { ReceiptPanel } from '@/components/warehouse/receiptPanel'
import { StocktakePanel } from '@/components/warehouse/StocktakePanel'
import { useWarehouseStock } from '@/components/warehouse/useWarehouseStock'
import { WarehouseStockTab } from '@/components/warehouse/WarehouseStockTab'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { PageId } from '@/types/navigation'

export interface WarehousePageProps {
  showCosts?: boolean
  onNavigate?: (page: PageId) => void
}

export function WarehousePage({ showCosts = false, onNavigate }: WarehousePageProps) {
  const { reload } = useWarehouseStock(showCosts)

  return (
    <Tabs defaultValue="stock" className="gap-4 md:gap-6">
      <TabsList className="h-11 w-full justify-start overflow-x-auto sm:w-fit md:h-9">
        <TabsTrigger value="stock" className="px-3">
          <Boxes />
          Stok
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
        <WarehouseStockTab showCosts={showCosts} onNavigate={onNavigate} />
      </TabsContent>
      <TabsContent value="receipts">
        <ReceiptPanel showCosts={showCosts} onPosted={reload} />
      </TabsContent>
      <TabsContent value="stocktake">
        <StocktakePanel showCosts={showCosts} onPosted={reload} />
      </TabsContent>
    </Tabs>
  )
}
