import { useRef, useState } from 'react'
import { ChevronDown, Download, FileSpreadsheet, FileText, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { downloadCsv, tablesToCsv } from '@/lib/export/csv'
import type { ExportTable } from '@/lib/export/tables'
import { downloadXlsx } from '@/lib/export/xlsx'

type ExportFormat = 'xlsx' | 'csv'

interface ExportMenuProps {
  /** File name without extension, e.g. `laporan-harian-2026-11-18`. */
  filename: string
  /** Called on click so the tables are built only when the user exports. */
  getTables: () => ExportTable[]
  disabled?: boolean
  label?: string
  className?: string
}

export function ExportMenu({ filename, getTables, disabled = false, label = 'Ekspor', className }: ExportMenuProps) {
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)

  async function runExport(format: ExportFormat) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    try {
      const tables = getTables()
      if (format === 'xlsx') await downloadXlsx(`${filename}.xlsx`, tables)
      else downloadCsv(`${filename}.csv`, tablesToCsv(tables))
    } catch {
      toast.error('Gagal membuat file ekspor. Coba lagi.')
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={className ?? 'h-11 md:h-9'}
          disabled={disabled || busy}
          aria-busy={busy}
        >
          {busy ? <Loader2 className="animate-spin" /> : <Download />}
          {busy ? 'Ekspor…' : label}
          <ChevronDown className="opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => void runExport('xlsx')}>
          <FileSpreadsheet />
          Excel (.xlsx)
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void runExport('csv')}>
          <FileText />
          CSV
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
