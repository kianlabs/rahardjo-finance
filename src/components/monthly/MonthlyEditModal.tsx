import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { updateItemMonthlyLimits } from '@/lib/data/monthlyRecap'
import type { MonthlyItemUsage } from '@/lib/monthly/types'

interface MonthlyEditModalProps {
  item: MonthlyItemUsage
  onClose: () => void
  onSaved: () => void
}

export function MonthlyEditModal({ item, onClose, onSaved }: MonthlyEditModalProps) {
  const [limit, setLimit] = useState(item.monthlyUsageLimit !== null ? String(item.monthlyUsageLimit) : '')
  const [threshold, setThreshold] = useState(
    item.monthlyWarningThreshold !== null ? String(item.monthlyWarningThreshold) : '',
  )
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setIsSubmitting(true)
    setError(null)
    const res = await updateItemMonthlyLimits(item.itemId, {
      monthlyUsageLimit: limit,
      monthlyWarningThreshold: threshold,
    })
    setIsSubmitting(false)
    if (!res.success) {
      setError(res.error || 'Terjadi kesalahan saat menyimpan')
      return
    }
    toast.success(`Batas bulanan ${item.itemName} disimpan`)
    onSaved()
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isSubmitting && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Atur batas bulanan</DialogTitle>
            <DialogDescription>
              {item.itemName} ({item.unitSymbol})
            </DialogDescription>
          </DialogHeader>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="grid gap-2">
            <Label htmlFor="monthly-limit">Batas pemakaian bulanan ({item.unitSymbol})</Label>
            <Input
              id="monthly-limit"
              type="number"
              step="any"
              inputMode="decimal"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              placeholder="Kosongkan jika tidak ada batas"
              className="text-base md:text-sm"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="monthly-threshold">Ambang peringatan ({item.unitSymbol})</Label>
            <Input
              id="monthly-threshold"
              type="number"
              step="any"
              inputMode="decimal"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              placeholder="Harus ≤ batas pemakaian"
              className="text-base md:text-sm"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Batal
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="animate-spin" />}
              {isSubmitting ? 'Menyimpan…' : 'Simpan batas'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
