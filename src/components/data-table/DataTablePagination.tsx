import { ChevronLeft, ChevronRight } from 'lucide-react'

import { Button } from '@/components/ui/button'

interface DataTablePaginationProps {
  pageIndex: number
  pageCount: number
  rowCount: number
  canPrevious: boolean
  canNext: boolean
  onPrevious: () => void
  onNext: () => void
}

export function DataTablePagination({
  pageIndex,
  pageCount,
  rowCount,
  canPrevious,
  canNext,
  onPrevious,
  onNext,
}: DataTablePaginationProps) {
  if (rowCount === 0) return null

  return (
    <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
      <span>{rowCount.toLocaleString('id-ID')} baris</span>
      {pageCount > 1 && (
        <div className="flex items-center gap-2">
          <span className="num">
            Hal. {pageIndex + 1} / {pageCount}
          </span>
          <Button variant="outline" size="icon-sm" onClick={onPrevious} disabled={!canPrevious} aria-label="Halaman sebelumnya">
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon-sm" onClick={onNext} disabled={!canNext} aria-label="Halaman berikutnya">
            <ChevronRight />
          </Button>
        </div>
      )}
    </div>
  )
}
