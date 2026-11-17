import { useState } from 'react'
import { Check, FilePlus, Loader2, Save, Send } from 'lucide-react'

interface ShiftActionsProps {
  hasReport: boolean
  isDraft: boolean
  isOwner: boolean
  isSaving: boolean
  isSubmitting: boolean
  revenueEntered: boolean
  onCreateDraft: () => void
  onSaveDraft: () => void
  onSubmitReport: () => void
}

interface ConfirmPromptProps {
  isSubmitting: boolean
  revenueEntered: boolean
  onCancel: () => void
  onConfirm: () => void
}

function ConfirmPrompt({ isSubmitting, revenueEntered, onCancel, onConfirm }: ConfirmPromptProps) {
  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-xl bg-amber-50 border border-amber-300">
      <div className="text-xs sm:text-sm text-amber-950">
        {!revenueEntered && (
          <p className="font-semibold text-amber-900 mb-1">
            Omzet shift belum diisi. Setelah submit, omzet tidak bisa diisi lagi.
          </p>
        )}
        <p className="font-medium">
          Yakin ingin submit laporan ini? Setelah disubmit, perubahan hanya bisa dilakukan admin lewat koreksi yang tercatat.
        </p>
      </div>
      <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="px-3 py-1.5 rounded-md border border-amber-300 text-xs font-semibold text-amber-900 hover:bg-amber-100"
        >
          Batal
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isSubmitting}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-coffee-900 text-cream-50 text-xs font-semibold hover:bg-coffee-950 disabled:opacity-50"
        >
          {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
          Ya, Submit Sekarang
        </button>
      </div>
    </div>
  )
}

export function ShiftActions({
  hasReport,
  isDraft,
  isOwner,
  isSaving,
  isSubmitting,
  revenueEntered,
  onCreateDraft,
  onSaveDraft,
  onSubmitReport,
}: ShiftActionsProps) {
  const [showConfirm, setShowConfirm] = useState(false)

  if (!hasReport) {
    return (
      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onCreateDraft}
          disabled={isSaving}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-coffee-800 text-cream-50 text-sm font-semibold hover:bg-coffee-950 transition-colors disabled:opacity-50"
        >
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <FilePlus className="w-4 h-4" />}
          Buat Draft Laporan
        </button>
      </div>
    )
  }

  if (!isDraft || !isOwner) return null

  if (showConfirm) {
    return (
      <ConfirmPrompt
        isSubmitting={isSubmitting}
        revenueEntered={revenueEntered}
        onCancel={() => setShowConfirm(false)}
        onConfirm={() => {
          setShowConfirm(false)
          onSubmitReport()
        }}
      />
    )
  }

  return (
    <div className="flex items-center justify-end gap-3 pt-2">
      <button
        type="button"
        onClick={onSaveDraft}
        disabled={isSaving || isSubmitting}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-coffee-700 text-coffee-900 bg-white text-sm font-semibold hover:bg-cream-100 transition-colors disabled:opacity-50"
      >
        {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        Simpan Draft
      </button>

      <button
        type="button"
        onClick={() => setShowConfirm(true)}
        disabled={isSaving || isSubmitting}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-coffee-800 text-cream-50 text-sm font-semibold hover:bg-coffee-950 transition-colors disabled:opacity-50"
      >
        {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        Submit Laporan
      </button>
    </div>
  )
}
