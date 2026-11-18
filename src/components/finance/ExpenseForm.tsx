import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { createExpense, type ExpenseCategoryRow } from '@/lib/finance/api'
import { todayIsoDate } from '@/lib/finance/presentation'
import { expenseInputSchema } from '@/lib/finance/schema'
import { fieldInputClass, FormAlert, FormField } from './formParts'

interface ExpenseFormProps {
  categories: ExpenseCategoryRow[]
  onSaved: () => void
  className?: string
}

export function ExpenseForm({ categories, onSaved, className }: ExpenseFormProps) {
  const [categoryId, setCategoryId] = useState('')
  const [expenseDate, setExpenseDate] = useState(todayIsoDate)
  const [amount, setAmount] = useState('')
  const [paymentReference, setPaymentReference] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const parsed = expenseInputSchema.safeParse({ categoryId, expenseDate, amount: Number(amount), paymentReference, notes })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Pengeluaran tidak valid.')
      return
    }
    setIsSaving(true)
    const result = await createExpense(parsed.data)
    setIsSaving(false)
    if (!result.success) {
      setError(result.error)
      return
    }
    setAmount('')
    setPaymentReference('')
    setNotes('')
    setError(null)
    toast.success('Pengeluaran disimpan')
    onSaved()
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Catat pengeluaran</CardTitle>
        <CardDescription>Bukan pembelian dan bukan HPP. Tidak dipotong dari laba kotor.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
          <FormField id="expense-category" label="Kategori" required>
            <Select value={categoryId} onValueChange={setCategoryId} disabled={categories.length === 0}>
              <SelectTrigger id="expense-category" className={`w-full ${fieldInputClass}`}>
                <SelectValue placeholder="Pilih kategori" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <FormField id="expense-date" label="Tanggal" required>
            <Input id="expense-date" type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} className={fieldInputClass} />
          </FormField>
          <FormField id="expense-amount" label="Jumlah (Rp)" required>
            <Input id="expense-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className={fieldInputClass} />
          </FormField>
          <FormField id="expense-reference" label="Referensi pembayaran">
            <Input id="expense-reference" value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} className={fieldInputClass} />
          </FormField>
          <FormField id="expense-notes" label="Catatan" className="md:col-span-2">
            <Textarea id="expense-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="text-base md:text-sm" />
          </FormField>
          <div className="grid gap-3 md:col-span-2">
            {categories.length === 0 && (
              <p className="text-sm text-muted-foreground">Tambahkan atau aktifkan kategori sebelum mencatat pengeluaran.</p>
            )}
            <FormAlert message={error} />
            <Button type="submit" disabled={isSaving || categories.length === 0} className="justify-self-start">
              {isSaving && <Loader2 className="animate-spin" />}
              {isSaving ? 'Menyimpan…' : 'Simpan pengeluaran'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
