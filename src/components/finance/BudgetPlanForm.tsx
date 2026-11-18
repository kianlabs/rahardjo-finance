import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { createBudgetLine, type ExpenseCategoryRow } from '@/lib/finance/api'
import { budgetLineInputSchema } from '@/lib/finance/schema'
import { fieldInputClass, FormAlert, FormField } from './formParts'

interface BudgetPlanFormProps {
  yearMonth: string
  monthLabel: string
  categories: ExpenseCategoryRow[]
  isLoading: boolean
  onSaved: () => void
  className?: string
}

export function BudgetPlanForm({ yearMonth, monthLabel, categories, isLoading, onSaved, className }: BudgetPlanFormProps) {
  const [categoryId, setCategoryId] = useState('')
  const [plannedAmount, setPlannedAmount] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const noCategories = !isLoading && categories.length === 0

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const parsed = budgetLineInputSchema.safeParse({
      periodMonth: yearMonth,
      categoryId,
      plannedAmount: Number(plannedAmount),
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Baris anggaran tidak valid.')
      return
    }
    setIsSaving(true)
    const result = await createBudgetLine(parsed.data)
    setIsSaving(false)
    if (!result.success) {
      setError(result.error)
      return
    }
    setPlannedAmount('')
    setError(null)
    toast.success('Rencana anggaran disimpan')
    onSaved()
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Rencana anggaran</CardTitle>
        <CardDescription>Anggaran adalah rencana, bukan pengeluaran. Berlaku untuk {monthLabel}.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <FormField id="budget-category" label="Kategori" required>
            <Select value={categoryId} onValueChange={setCategoryId} disabled={categories.length === 0}>
              <SelectTrigger id="budget-category" className={`w-full ${fieldInputClass}`}>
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
          <FormField id="budget-amount" label="Jumlah rencana (Rp)" required>
            <Input
              id="budget-amount"
              inputMode="decimal"
              value={plannedAmount}
              onChange={(e) => setPlannedAmount(e.target.value)}
              placeholder="0"
              className={fieldInputClass}
            />
          </FormField>
          {noCategories && (
            <p className="text-sm text-muted-foreground">
              Belum ada kategori aktif. Tambahkan kategori di halaman Pengeluaran sebelum membuat rencana.
            </p>
          )}
          <FormAlert message={error} />
          <Button type="submit" disabled={isSaving || categories.length === 0} className="justify-self-start">
            {isSaving && <Loader2 className="animate-spin" />}
            {isSaving ? 'Menyimpan…' : 'Simpan rencana'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
