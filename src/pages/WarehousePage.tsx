import { useMemo, useState } from 'react'

import { ReceiptPanel } from '../components/warehouse/receiptPanel'
import { StocktakePanel } from '../components/warehouse/StocktakePanel'
import { WarehouseAlertBanner } from '../components/warehouse/WarehouseAlertBanner'
import { WarehouseFilterTabs } from '../components/warehouse/WarehouseFilterTabs'
import {
  WarehouseEmptyState,
  WarehouseErrorBanner,
  WarehouseLoadingState,
} from '../components/warehouse/WarehouseStates'
import { WarehouseSummaryCards } from '../components/warehouse/WarehouseSummaryCards'
import { WarehouseTable } from '../components/warehouse/WarehouseTable'
import { WarehouseTransferModal } from '../components/warehouse/WarehouseTransferModal'
import { useWarehouseStock } from '../components/warehouse/useWarehouseStock'
import { filterStockItems } from '../lib/warehouse/mapStock'
import type { GroupedStockItem, StockStatus } from '../types/warehouse'
import type { PageId } from '../types/navigation'

export interface WarehousePageProps {
  showCosts?: boolean
  onNavigate?: (page: PageId) => void
}

export function WarehousePage({ showCosts = false, onNavigate }: WarehousePageProps) {
  const { loading, error, groupedItems, summary, categories, reload } =
    useWarehouseStock(showCosts)

  const [searchQuery, setSearchQuery] = useState('')
  const [activeStatus, setActiveStatus] = useState<'all' | StockStatus>('all')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [isTransferOpen, setIsTransferOpen] = useState(false)
  const [transferTarget, setTransferTarget] = useState<GroupedStockItem | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const filteredItems = useMemo(() => {
    return filterStockItems(groupedItems, searchQuery, selectedCategory, activeStatus)
  }, [groupedItems, searchQuery, selectedCategory, activeStatus])

  const stockBlocked = groupedItems.length === 0

  return (
    <div className="space-y-6 text-coffee-950">
      <ReceiptPanel onPosted={reload} />
      <StocktakePanel showCosts={showCosts} onPosted={reload} />
      {stockBlocked && loading ? (
        <WarehouseLoadingState />
      ) : stockBlocked && error ? (
        <WarehouseErrorBanner message={error} onRetry={reload} />
      ) : stockBlocked ? (
        <WarehouseEmptyState onAddItem={() => onNavigate?.('master')} />
      ) : (
        <>
          <WarehouseAlertBanner
            successMessage={successMessage}
            onClearSuccess={() => setSuccessMessage(null)}
            error={error}
            onRetry={reload}
          />
          <WarehouseSummaryCards summary={summary} showCosts={showCosts} />
          <WarehouseFilterTabs
            activeStatus={activeStatus}
            onSelectStatus={setActiveStatus}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            categories={categories}
            counts={{
              all: summary.totalItems,
              aman: summary.safeCount,
              restock: summary.needRestockCount,
              habis: summary.outOfStockCount,
            }}
            onOpenTransfer={() => {
              setTransferTarget(null)
              setIsTransferOpen(true)
            }}
          />
          <WarehouseTable
            items={filteredItems}
            totalItemsCount={summary.totalItems}
            showCosts={showCosts}
            onTransferItem={(item) => {
              setTransferTarget(item)
              setIsTransferOpen(true)
            }}
          />
          <WarehouseTransferModal
            isOpen={isTransferOpen}
            onClose={() => setIsTransferOpen(false)}
            items={groupedItems}
            preselectedItemId={transferTarget?.itemId}
            onSuccess={(msg) => {
              setIsTransferOpen(false)
              setTransferTarget(null)
              setSuccessMessage(msg)
              reload()
            }}
          />
        </>
      )}
    </div>
  )
}
