import { useState, type FormEvent } from 'react'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { EmptyState, Skeleton } from '@/components/ui/states'
import {
  createExpenseCategory,
  deleteExpenseCategory,
  setExpenseCategoryActive,
  type ExpenseCategoryRow,
} from '@/lib/finance/api'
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
  const [deletingTarget, setDeletingTarget] = useState<ExpenseCategoryRow | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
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
    setError(null)
    onChanged()
  }

  async function confirmDelete() {
    if (!deletingTarget) return
    setIsDeleting(true)
    const result = await deleteExpenseCategory(deletingTarget.id)
    setIsDeleting(false)
    setDeletingTarget(null)
    if (!result.success) {
      setError(result.error)
      return
    }
    setError(null)
    toast.success('Kategori dihapus')
    onChanged()
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Kategori pengeluaran</CardTitle>
        <CardDescription>
          Kelola daftar kategori biaya operasional. Kategori yang belum dipakai dapat dihapus; yang sudah memiliki transaksi dapat dinonaktifkan.
        </CardDescription>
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
                <div className="flex items-center gap-1.5">
                  {!category.isActive && <Badge variant="secondary">Nonaktif</Badge>}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={togglingId === category.id || isDeleting}
                    onClick={() => toggle(category)}
                  >
                    {category.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="text-muted-foreground hover:text-destructive"
                    disabled={togglingId === category.id || isDeleting}
                    onClick={() => setDeletingTarget(category)}
                    aria-label={`Hapus kategori ${category.name}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      <AlertDialog
        open={deletingTarget !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !isDeleting) setDeletingTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus kategori &ldquo;{deletingTarget?.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              Kategori akan dihapus permanen. Jika masih digunakan pada data pengeluaran atau budget, penghapusan akan ditolak otomatis.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={(event) => {
                event.preventDefault()
                void confirmDelete()
              }}
            >
              {isDeleting && <Loader2 className="animate-spin" />}
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
