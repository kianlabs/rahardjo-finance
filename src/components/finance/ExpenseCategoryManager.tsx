import { useState, type FormEvent } from 'react'
import { Loader2, Plus } from 'lucide-react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { EmptyState, Skeleton } from '@/components/ui/states'
import { createExpenseCategory, setExpenseCategoryActive, type ExpenseCategoryRow } from '@/lib/finance/api'
import { financeListEmpty } from '@/lib/finance/gaps'
import { expenseCategoryInputSchema } from '@/lib/finance/schema'
import { fieldInputClass, FormAlert, FormField } from './formParts'

interface ExpenseCategoryManagerProps {
  categories: ExpenseCategoryRow[]
  isLoading: boolean
  onChanged: () => void
  className?: string
}

export function ExpenseCategoryManager({ categories, isLoading, onChanged, className }: ExpenseCategoryManagerProps) {
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const empty = financeListEmpty.expenseCategories

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    const parsed = expenseCategoryInputSchema.safeParse({ name })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Kategori tidak valid.')
      return
    }
    setIsSaving(true)
    const result = await createExpenseCategory(parsed.data)
    setIsSaving(false)
    if (!result.success) {
      setError(result.error)
      return
    }
    setName('')
    setError(null)
    toast.success('Kategori ditambahkan')
    onChanged()
  }

  async function toggle(category: ExpenseCategoryRow) {
    setTogglingId(category.id)
    const result = await setExpenseCategoryActive(category.id, !category.isActive)
    setTogglingId(null)
    if (!result.success) {
      setError(result.error)
      return
    }
    onChanged()
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Kategori pengeluaran</CardTitle>
        <CardDescription>Kategori yang tidak dipakai dinonaktifkan, tidak dihapus.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <form onSubmit={handleCreate} className="flex items-end gap-2">
          <FormField id="category-name" label="Nama kategori" required className="flex-1">
            <Input id="category-name" value={name} onChange={(e) => setName(e.target.value)} className={fieldInputClass} />
          </FormField>
          <Button type="submit" disabled={isSaving} className="h-11 md:h-9">
            {isSaving ? <Loader2 className="animate-spin" /> : <Plus />}
            Tambah
          </Button>
        </form>
        <FormAlert message={error} />
        {isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : categories.length === 0 ? (
          <EmptyState title={empty.title} description={empty.detail} />
        ) : (
          <ul className="divide-y rounded-lg border">
            {categories.map((category) => (
              <li key={category.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span className={category.isActive ? undefined : 'text-muted-foreground'}>{category.name}</span>
                <div className="flex items-center gap-2">
                  {!category.isActive && <Badge variant="secondary">Nonaktif</Badge>}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={togglingId === category.id}
                    onClick={() => toggle(category)}
                  >
                    {category.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
