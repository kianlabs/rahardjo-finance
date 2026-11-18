import { useState, type FormEvent } from 'react'
import { Loader2, Plus } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { createPurchase, type NamedOption } from '@/lib/finance/api'
import { formatRupiah } from '@/lib/finance/money'
import { todayIsoDate } from '@/lib/finance/presentation'
import { purchaseInputSchema } from '@/lib/finance/schema'
import { fieldInputClass, FormAlert, FormField } from './formParts'
import { blankLine, linePreview, type LineDraft } from './purchaseDraft'
import { PurchaseLineFields } from './PurchaseLineFields'

interface PurchaseCreateSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  vendors: NamedOption[]
  items: NamedOption[]
  missingMaster: boolean
  onCreated: () => void
}

export function PurchaseCreateSheet({ open, onOpenChange, vendors, items, missingMaster, onCreated }: PurchaseCreateSheetProps) {
  const [vendorId, setVendorId] = useState('')
  const [purchasedOn, setPurchasedOn] = useState(todayIsoDate)
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<LineDraft[]>([{ itemId: '', quantity: '', unitPrice: '' }])
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const [seenItems, setSeenItems] = useState(items)

  // Preselect the first item whenever master data reloads, unless the user already picked one.
  if (items !== seenItems) {
    setSeenItems(items)
    setLines((current) => (current.some((line) => line.itemId) ? current : [blankLine(items)]))
  }

  const grandTotal = lines.reduce((sum, line) => sum + (linePreview(line) ?? 0), 0)

  function patchLine(index: number, patch: Partial<LineDraft>) {
    setLines((current) => current.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)))
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const parsed = purchaseInputSchema.safeParse({
      vendorId,
      purchasedOn,
      notes,
      lines: lines.map((line) => ({ itemId: line.itemId, quantity: Number(line.quantity), unitPrice: Number(line.unitPrice) })),
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Pembelian tidak valid.')
      return
    }
    setIsSaving(true)
    const result = await createPurchase(parsed.data)
    setIsSaving(false)
    if (!result.success) {
      setError(result.error)
      return
    }
    setNotes('')
    setLines([blankLine(items)])
    setError(null)
    toast.success('Draf pembelian disimpan')
    onCreated()
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-2xl">
        <form onSubmit={handleSubmit} className="flex h-full flex-col">
          <SheetHeader className="border-b">
            <SheetTitle>Catat pembelian</SheetTitle>
            <SheetDescription>Pesanan ke vendor. Jumlah ini bukan HPP dan tidak menambah stok; stok bertambah saat penerimaan barang.</SheetDescription>
          </SheetHeader>
          <div className="grid flex-1 content-start gap-4 overflow-y-auto p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="purchase-vendor" label="Vendor" required>
                <Select value={vendorId} onValueChange={setVendorId}>
                  <SelectTrigger id="purchase-vendor" className={`w-full ${fieldInputClass}`}>
                    <SelectValue placeholder="Pilih vendor" />
                  </SelectTrigger>
                  <SelectContent>
                    {vendors.map((vendor) => (
                      <SelectItem key={vendor.id} value={vendor.id}>
                        {vendor.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField id="purchase-date" label="Tanggal" required>
                <Input id="purchase-date" type="date" value={purchasedOn} onChange={(e) => setPurchasedOn(e.target.value)} className={fieldInputClass} />
              </FormField>
            </div>
            <div className="grid gap-3">
              {lines.map((line, index) => (
                <PurchaseLineFields
                  key={index}
                  index={index}
                  line={line}
                  items={items}
                  canRemove={lines.length > 1}
                  onChange={(patch) => patchLine(index, patch)}
                  onRemove={() => setLines((current) => current.filter((_, i) => i !== index))}
                />
              ))}
              <Button type="button" variant="outline" className="justify-self-start" onClick={() => setLines((current) => [...current, blankLine(items)])}>
                <Plus />
                Tambah baris
              </Button>
            </div>
            <FormField id="purchase-notes" label="Catatan">
              <Textarea id="purchase-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="text-base md:text-sm" />
            </FormField>
            {missingMaster && (
              <p className="text-sm text-muted-foreground">Vendor aktif dan item aktif di master data diperlukan sebelum pembelian dicatat.</p>
            )}
            <FormAlert message={error} />
          </div>
          <SheetFooter className="flex-row items-center justify-between border-t">
            <span className="text-sm text-muted-foreground">
              Total <span className="text-base font-semibold text-foreground num">{formatRupiah(grandTotal)}</span>
            </span>
            <Button type="submit" disabled={isSaving || missingMaster}>
              {isSaving && <Loader2 className="animate-spin" />}
              {isSaving ? 'Menyimpan…' : 'Simpan draf'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
