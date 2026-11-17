import { useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  FilePlus,
  Loader2,
  Save,
  Send,
  X,
} from 'lucide-react'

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
    <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-amber-300 shadow-md space-y-4 animate-in fade-in duration-200">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-amber-500 text-coffee-950">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-amber-950">
              Konfirmasi Kirim Laporan Shift
            </h4>
            <p className="text-xs text-amber-800">
              Pastikan semua data di bar dan kasir sudah dicek sebelum kirim.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="p-1 rounded-lg text-amber-700 hover:bg-amber-200/60 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Barista checklist before submit */}
      <div className="space-y-2 bg-white/80 p-3.5 rounded-xl border border-amber-200 text-xs">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="text-coffee-900 font-medium">
            Sisa fisik bahan baku di meja bar telah dihitung dengan cermat.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="text-coffee-900 font-medium">
            Kalibrasi grinder dan bahan terbuang sudah dilengkapi alasannya.
          </span>
        </div>
        <div className="flex items-center gap-2">
          {revenueEntered ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          )}
          <span className={`font-semibold ${revenueEntered ? 'text-emerald-800' : 'text-amber-900'}`}>
            {revenueEntered
              ? 'Setoran omzet kasir sudah dicatat.'
              : 'Perhatian: Setoran omzet kasir belum diisi! Disarankan mengisi omzet sebelum submit.'}
          </span>
        </div>
      </div>

      <p className="text-[11px] text-amber-900 font-medium">
        Setelah disubmit resmi, stok shift ini akan dikunci dan dibukukan ke jurnal. Koreksi setelah submit hanya dapat dilakukan oleh Admin.
      </p>

      {/* Action Buttons in Confirm Modal */}
      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="px-4 py-2.5 rounded-xl border border-amber-300 text-xs sm:text-sm font-bold text-amber-950 bg-white hover:bg-amber-100 transition-colors cursor-pointer text-center"
        >
          Periksa Lagi (Batal)
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-coffee-900 text-cream-50 text-xs sm:text-sm font-extrabold hover:bg-coffee-950 shadow-md transition-all cursor-pointer disabled:opacity-50"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Mengirim Laporan...
            </>
          ) : (
            <>
              <Check className="w-4 h-4" />
              Ya, Kirim Laporan Shift Sekarang
            </>
          )}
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
      <div className="bg-gradient-to-r from-coffee-900 to-coffee-800 p-5 rounded-2xl text-cream-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-400 text-coffee-950 text-xs font-bold">
              5
            </span>
            <h4 className="text-sm sm:text-base font-bold text-white">
              Mulai Input Laporan Shift Ini
            </h4>
          </div>
          <p className="text-xs text-cream-200">
            Klik tombol di sebelah kanan untuk menarik stok awal dari gudang dan shift sebelumnya.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateDraft}
          disabled={isSaving}
          className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-amber-400 text-coffee-950 text-sm font-extrabold hover:bg-amber-300 transition-all shadow-md cursor-pointer disabled:opacity-50 shrink-0"
        >
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Menyiapkan Draf...
            </>
          ) : (
            <>
              <FilePlus className="w-4 h-4" />
              Mulai Buat Draf Shift
              <ArrowRight className="w-4 h-4" />
            </>
          )}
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
    <div className="bg-gradient-to-br from-cream-50 via-white to-cream-100/60 p-4 sm:p-5 rounded-2xl border border-cream-200 shadow-sm space-y-3">
      <div className="flex items-center justify-between pb-2 border-b border-cream-200">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-coffee-800 text-cream-50 text-xs font-bold shadow-xs">
            5
          </span>
          <div>
            <h4 className="text-sm font-bold text-coffee-950">Langkah 5: Simpan atau Kirim Laporan</h4>
            <p className="text-[11px] text-coffee-600">
              Simpan draf jika masih bekerja, atau kirim laporan jika shift telah berakhir.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-1">
        {/* Tombol Simpan Draf (Secondary) */}
        <button
          type="button"
          onClick={onSaveDraft}
          disabled={isSaving || isSubmitting}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border-2 border-coffee-700 text-coffee-900 bg-white text-xs sm:text-sm font-bold hover:bg-cream-100 transition-all shadow-xs disabled:opacity-50 cursor-pointer"
        >
          {isSaving ? (
            <Loader2 className="w-4 h-4 animate-spin text-coffee-800" />
          ) : (
            <Save className="w-4 h-4 text-coffee-800" />
          )}
          Simpan Draf Sementara
        </button>

        {/* Tombol Kirim Laporan Shift (Primary Besar & Jelas) */}
        <button
          type="button"
          onClick={() => setShowConfirm(true)}
          disabled={isSaving || isSubmitting}
          className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-coffee-900 text-cream-50 text-sm sm:text-base font-extrabold hover:bg-coffee-950 transition-all shadow-md hover:shadow-lg disabled:opacity-50 cursor-pointer"
        >
          {isSubmitting ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Send className="w-5 h-5 text-amber-400" />
          )}
          Kirim Laporan Shift
        </button>
      </div>
    </div>
  )
}
