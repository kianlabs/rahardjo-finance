import { useState } from 'react'
import { Download, FileDown, FileUp, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'

export interface ExcelToolbarProps {
  onExport?: () => Promise<void> | void
  exportDisabled?: boolean
  exportLabel?: string
  canImport?: boolean
  onDownloadTemplate?: () => Promise<void> | void
  onOpenImport?: () => void
  size?: 'sm' | 'default'
}

export function ExcelToolbar({
  onExport,
  exportDisabled = false,
  exportLabel = 'Ekspor Excel',
  canImport = false,
  onDownloadTemplate,
  onOpenImport,
  size = 'default',
}: ExcelToolbarProps) {
  const [exporting, setExporting] = useState(false)
  const [downloadingTemplate, setDownloadingTemplate] = useState(false)

  async function handleExport() {
    if (!onExport || exporting) return
    setExporting(true)
    try {
      await onExport()
    } catch {
      toast.error('Gagal membuat file Excel. Coba lagi.')
    } finally {
      setExporting(false)
    }
  }

  async function handleTemplate() {
    if (!onDownloadTemplate || downloadingTemplate) return
    setDownloadingTemplate(true)
    try {
      await onDownloadTemplate()
    } catch {
      toast.error('Gagal membuat template Excel. Coba lagi.')
    } finally {
      setDownloadingTemplate(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {onExport && (
        <Button
          type="button"
          variant="outline"
          size={size}
          disabled={exportDisabled || exporting}
          onClick={() => void handleExport()}
        >
          {exporting ? <Loader2 className="animate-spin" /> : <Download />}
          {exporting ? 'Menyiapkan…' : exportLabel}
        </Button>
      )}
      {canImport && onDownloadTemplate && (
        <Button
          type="button"
          variant="outline"
          size={size}
          disabled={downloadingTemplate}
          onClick={() => void handleTemplate()}
        >
          {downloadingTemplate ? <Loader2 className="animate-spin" /> : <FileDown />}
          Download Template
        </Button>
      )}
      {canImport && onOpenImport && (
        <Button type="button" variant="outline" size={size} onClick={onOpenImport}>
          <FileUp />
          Impor Excel
        </Button>
      )}
    </div>
  )
}
