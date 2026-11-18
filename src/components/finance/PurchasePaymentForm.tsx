import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { createPayment } from '@/lib/finance/api'
import { todayIsoDate } from '@/lib/finance/presentation'
import { paymentInputSchema } from '@/lib/finance/schema'
import { fieldInputClass, FormAlert, FormField } from './formParts'

interface PurchasePaymentFormProps {
  purchaseId: string
  onPaid: () => void
}

export function PurchasePaymentForm({ purchaseId, onPaid }: PurchasePaymentFormProps) {
  const [paidOn, setPaidOn] = useState(todayIsoDate)
  const [amount, setAmount] = useState('')
  const [reference, setReference] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const parsed = paymentInputSchema.safeParse({ purchaseId, paidOn, amount: Number(amount), reference })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Pembayaran tidak valid.')
      return
    }
    setIsSaving(true)
    const result = await createPayment(parsed.data)
    setIsSaving(false)
    if (!result.success) {
      setError(result.error)
      return
    }
    setPaidOn(todayIsoDate())
    setAmount('')
    setReference('')
    setError(null)
    toast.success('Pembayaran dicatat')
    onPaid()
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="payment-date" label="Tanggal bayar" required>
          <Input id="payment-date" type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} className={fieldInputClass} />
        </FormField>
        <FormField id="payment-amount" label="Jumlah bayar (Rp)" required>
          <Input
            id="payment-amount"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            className={fieldInputClass}
          />
        </FormField>
      </div>
      <FormField id="payment-reference" label="Referensi">
        <Input id="payment-reference" value={reference} onChange={(e) => setReference(e.target.value)} className={fieldInputClass} />
      </FormField>
      <FormAlert message={error} />
      <Button type="submit" disabled={isSaving} className="justify-self-end">
        {isSaving && <Loader2 className="animate-spin" />}
        {isSaving ? 'Menyimpan…' : 'Catat pembayaran'}
      </Button>
    </form>
  )
}
