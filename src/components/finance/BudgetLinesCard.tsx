import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { ConfirmDeleteDialog } from '@/components/common/ConfirmDeleteDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { EmptyState, Skeleton } from '@/components/ui/states'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { deleteBudgetLine, type BudgetLineRow } from '@/lib/finance/api'
import { financeListEmpty } from '@/lib/finance/gaps'
import { formatRupiah } from '@/lib/finance/money'
import { cn } from '@/lib/utils'
import { Rupiah } from './formParts'

function usagePercent(line: BudgetLineRow): number {
  if (line.plannedAmount > 0) return (line.actualAmount / line.plannedAmount) * 100
  return line.actualAmount > 0 ? 100 : 0
}

function UsageCell({ line }: { line: BudgetLineRow }) {
  const pct = usagePercent(line)
  const over = line.remainingAmount < 0
  return (
    <div className="grid min-w-32 gap-1.5">
      <Progress
        value={Math.min(100, pct)}
        aria-label={`Terpakai ${Math.round(pct)}%`}
        className={cn(over && 'bg-danger-soft [&_[data-slot=progress-indicator]]:bg-danger')}
      />
      <span className="text-xs text-muted-foreground num">{Math.round(pct).toLocaleString('id-ID')}% terpakai</span>
    </div>
  )
}

interface BudgetLinesCardProps {
  lines: BudgetLineRow[]
  monthLabel: string
  isLoading: boolean
  onChanged?: () => void
  className?: string
}

export function BudgetLinesCard({ lines, monthLabel, isLoading, onChanged, className }: BudgetLinesCardProps) {
  const [deletingTarget, setDeletingTarget] = useState<BudgetLineRow | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const planned = lines.reduce((sum, line) => sum + line.plannedAmount, 0)
  const actual = lines.reduce((sum, line) => sum + line.actualAmount, 0)
  const remaining = lines.reduce((sum, line) => sum + line.remainingAmount, 0)
  const empty = financeListEmpty.budgetLines

  async function confirmDelete() {
    if (!deletingTarget) return
    setIsDeleting(true)
    const result = await deleteBudgetLine(deletingTarget.id)
    setIsDeleting(false)
    setDeletingTarget(null)
    if (!result.success) {
      toast.error(result.error || 'Gagal menghapus baris anggaran.')
      return
    }
    toast.success('Baris anggaran dihapus')
    onChanged?.()
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Realisasi {monthLabel}</CardTitle>
        <CardDescription>
          {lines.length > 0
            ? `${formatRupiah(actual)} dari ${formatRupiah(planned)} terpakai. Sisa = rencana − pengeluaran kategori yang sama.`
            : 'Sisa = rencana − pengeluaran kategori yang sama.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : lines.length === 0 ? (
          <EmptyState title={empty.title} description={empty.detail} />
        ) : (
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow className="hover:bg-transparent">
                  <TableHead>Kategori</TableHead>
                  <TableHead className="text-right">Rencana</TableHead>
                  <TableHead className="text-right">Aktual</TableHead>
                  <TableHead className="text-right">Sisa</TableHead>
                  <TableHead>Pemakaian</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Aksi</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lines.map((line) => (
                  <TableRow key={line.id}>
                    <TableCell className="font-medium">{line.categoryName}</TableCell>
                    <TableCell className="text-right num"><Rupiah value={line.plannedAmount} /></TableCell>
                    <TableCell className="text-right num"><Rupiah value={line.actualAmount} /></TableCell>
                    <TableCell className={cn('text-right num', line.remainingAmount < 0 && 'font-medium text-danger-foreground')}>
                      {formatRupiah(line.remainingAmount)}
                    </TableCell>
                    <TableCell><UsageCell line={line} /></TableCell>
                    <TableCell>
                      {line.remainingAmount < 0 ? <Badge variant="bad">Lewat rencana</Badge> : <Badge variant="good">Dalam rencana</Badge>}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground hover:text-destructive"
                        disabled={isDeleting}
                        onClick={() => setDeletingTarget(line)}
                        aria-label={`Hapus anggaran ${line.categoryName}`}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell>Total</TableCell>
                  <TableCell className="text-right num"><Rupiah value={planned} /></TableCell>
                  <TableCell className="text-right num"><Rupiah value={actual} /></TableCell>
                  <TableCell className={cn('text-right num', remaining < 0 && 'text-danger-foreground')}>{formatRupiah(remaining)}</TableCell>
                  <TableCell colSpan={3} />
                </TableRow>
              </TableFooter>
            </Table>
          </div>
        )}
      </CardContent>

      <ConfirmDeleteDialog
        open={deletingTarget !== null}
        title={`Hapus rencana anggaran "${deletingTarget?.categoryName ?? ''}"?`}
        description={`Baris rencana anggaran untuk ${monthLabel} akan dihapus permanen. Data pengeluaran aktual tidak ikut terhapus.`}
        busy={isDeleting}
        onCancel={() => setDeletingTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </Card>
  )
}
