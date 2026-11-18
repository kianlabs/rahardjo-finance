import { useState } from 'react'
import { FileDown, FileUp } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import type { MasterCatalog } from '@/lib/master/data'
import { downloadImportTemplate } from '@/lib/master/importTemplate'
import { ImportDialog } from './ImportDialog'

interface ImportButtonProps {
  catalog: MasterCatalog
  onImported: () => Promise<void> | void
}

/** ADMIN-only entry point: download the template or import a filled file. */
export function ImportButton({ catalog, onImported }: ImportButtonProps) {
  const [open, setOpen] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)

  async function handleTemplate() {
    setIsDownloading(true)
    try {
      await downloadImportTemplate(catalog.units.map((unit) => unit.symbol))
    } catch {
      toast.error('Template gagal dibuat. Coba lagi.')
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" size="sm" onClick={() => void handleTemplate()} disabled={isDownloading}>
        <FileDown />
        Unduh template
      </Button>
      <Button type="button" size="sm" onClick={() => setOpen(true)}>
        <FileUp />
        Impor dari Excel
      </Button>
      <ImportDialog open={open} onOpenChange={setOpen} catalog={catalog} onImported={onImported} />
    </div>
  )
}
