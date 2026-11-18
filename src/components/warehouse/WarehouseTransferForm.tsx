import { useState } from 'react'
import { AlertCircle } from 'lucide-react'

import { WarehouseTransferActions } from './WarehouseTransferActions'
import { WarehouseTransferFields } from './WarehouseTransferFields'
import { transferWarehouseStock } from '../../lib/data/stock'
import { transferInputSchema } from '../../lib/warehouse/transferSchema'
import type { GroupedStockItem } from '../../types/warehouse'

interface WarehouseTransferFormProps {
  items: GroupedStockItem[]
  preselectedItemId?: string | null
  onSuccess: (message: string) => void
  onCancel: () => void
}

export function WarehouseTransferForm({
  items,
  preselectedItemId,
  onSuccess,
  onCancel,
}: WarehouseTransferFormProps) {
  const initialId = preselectedItemId || (items.length > 0 ? items[0].itemId : '')
  const [selectedItemId, setSelectedItemId] = useState(initialId)
  const [quantity, setQuantity] = useState('')
  const [notes, setNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const currentItem = items.find((i) => i.itemId === selectedItemId)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErrorMessage(null)
    if (!currentItem) {
      setErrorMessage('Pilih item terlebih dahulu')
      return
    }

    const qtyNumber = Number(quantity)
    const val = transferInputSchema.safeParse({ itemId: currentItem.itemId, quantity: qtyNumber, notes })
    if (!val.success) {
      setErrorMessage(val.error.issues[0]?.message || 'Data transfer tidak valid')
      return
    }

    setIsSubmitting(true)
    const res = await transferWarehouseStock({
      itemId: currentItem.itemId,
      quantity: qtyNumber,
      unitId: currentItem.baseUnitId,
      notes: notes.trim() || undefined,
    })
    setIsSubmitting(false)

    if (!res.success) {
      setErrorMessage(res.error || 'Gagal melakukan transfer')
      return
    }

    onSuccess(`Berhasil memindahkan ${qtyNumber} ${currentItem.baseUnit} ${currentItem.itemName} ke Bar.`)
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      {errorMessage && (
        <div className="p-3 rounded-lg bg-danger-soft border border-danger-border text-danger-foreground flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      <WarehouseTransferFields
        items={items}
        selectedItemId={selectedItemId}
        onSelectItemId={setSelectedItemId}
        quantity={quantity}
        onQuantityChange={setQuantity}
        notes={notes}
        onNotesChange={setNotes}
        disabled={isSubmitting}
      />

      <WarehouseTransferActions isSubmitting={isSubmitting} onCancel={onCancel} />
    </form>
  )
}
