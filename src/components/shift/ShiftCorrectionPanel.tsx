import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { History, Loader2, Save } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { correctShiftReport } from '@/lib/data/shiftCorrections'
import { calcClosing, type ShiftLineInput } from '@/lib/shift/calc'
import { validateCorrection } from '@/lib/shift/correctionSchema'
import { CorrectionReasonField } from './CorrectionReasonField'
import { ShiftNotes } from './ShiftNotes'
import { ShiftTable } from './ShiftTable'

interface ShiftCorrectionPanelProps {
  reportId: string
  lines: ShiftLineInput[]
  notes: string
  onCorrected: () => void
}

export function ShiftCorrectionPanel({ reportId, lines, notes, onCorrected }: ShiftCorrectionPanelProps) {
  const sourceKey = useMemo(
    () =>
      JSON.stringify({
        reportId,
        notes,
        lines: lines.map((line) => ({
          item_id: line.item_id,
          opening_qty: line.opening_qty,
          incoming_1_qty: line.incoming_1_qty,
          incoming_2_qty: line.incoming_2_qty,
          sold_qty: line.sold_qty,
          calibration_qty: line.calibration_qty,
          waste_qty: line.waste_qty,
          waste_reason: line.waste_reason ?? '',
          closing_qty: line.closing_qty,
        })),
      }),
    [reportId, notes, lines]
  )
  const [draftLines, setDraftLines] = useState<ShiftLineInput[]>(() => lines.map((line) => ({ ...line })))
  const [draftNotes, setDraftNotes] = useState(notes)
  const [reason, setReason] = useState('')
  const [errorsByItem, setErrorsByItem] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  // Reset the draft when the source report changes (adjusting state during render,
  // so the success message from the last save survives the reload).
  const [source, setSource] = useState({ sourceKey, lines, notes })
  if (source.sourceKey !== sourceKey || source.lines !== lines || source.notes !== notes) {
    setSource({ sourceKey, lines, notes })
    setDraftLines(lines.map((line) => ({ ...line })))
    setDraftNotes(notes)
    setReason('')
    setErrorsByItem({})
    setError(null)
  }

  const handleLineChange = (itemId: string, field: keyof ShiftLineInput, value: number | string) => {
    setSuccess(null)
    setDraftLines((prev) =>
      prev.map((line) => {
        if (line.item_id !== itemId) return line
        const updated =
          field === 'incoming_1_qty'
            ? { ...line, incoming_1_qty: Number(value) || 0, incoming_2_qty: 0 }
            : { ...line, [field]: value }
        if (field !== 'waste_reason') updated.closing_qty = calcClosing(updated)
        return updated
      })
    )
  }

  const handleSubmit = async () => {
    setError(null)
    setSuccess(null)
    const validation = validateCorrection({ reportId, reason, notes: draftNotes, lines: draftLines })
    if (!validation.isValid) {
      setErrorsByItem(validation.errorsByItem)
      setError(validation.error ?? 'Koreksi tidak valid')
      return
    }
    setErrorsByItem({})
    setIsSaving(true)
    const res = await correctShiftReport({ reportId, reason, notes: draftNotes, lines: draftLines })
    setIsSaving(false)
    if (res.error) {
      setError(res.error)
      return
    }
    const message = 'Koreksi tersimpan. Nilai sebelumnya tetap ada di riwayat koreksi.'
    setSuccess(message)
    // The page reloads after a correction and remounts this panel, so a toast keeps the confirmation visible.
    toast.success(message)
    onCorrected()
  }

  return (
    <Card className="border-info-border">
      <CardHeader>
        <CardTitle>Koreksi laporan terkirim</CardTitle>
        <CardDescription>
          Nilai yang tercatat sekarang tetap disimpan. Koreksi menulis nilai baru beserta alasan, tanpa menimpa data lama
          diam-diam. Omzet tidak diubah.
        </CardDescription>
        <CardAction>
          <Badge variant="info" icon={<History aria-hidden="true" />}>
            Tercatat di riwayat
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-6">
        <ShiftTable
          lines={draftLines}
          isReadOnly={false}
          canEditOpening
          openingHint="Dapat dikoreksi Admin"
          errorsByItem={errorsByItem}
          onChangeLine={handleLineChange}
        />
        <ShiftNotes
          notes={draftNotes}
          onChangeNotes={setDraftNotes}
          isReadOnly={false}
          inputId="shift-correction-notes"
          label="Catatan shift (koreksi)"
        />
        <CorrectionReasonField
          value={reason}
          onValueChange={(v) => {
            setReason(v)
            setSuccess(null)
          }}
        />
        {error && <p className="text-sm text-danger-foreground" role="alert">{error}</p>}
        {success && <p className="text-sm text-success-foreground" role="status">{success}</p>}
      </CardContent>
      <CardFooter className="justify-end">
        <Button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={isSaving || reason.trim().length === 0}
          className="w-full sm:w-auto"
        >
          {isSaving ? <Loader2 className="animate-spin" /> : <Save />}
          Simpan koreksi
        </Button>
      </CardFooter>
    </Card>
  )
}
