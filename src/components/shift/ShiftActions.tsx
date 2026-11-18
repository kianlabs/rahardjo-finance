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
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog'
import type { ShiftLineInput } from '../../lib/shift/calc'

interface ShiftActionsProps {
  hasReport: boolean
  isDraft: boolean
  isOwner: boolean
  isSaving: boolean
  isSubmitting: boolean
  revenueEntered: boolean
  lines?: ShiftLineInput[]
  onCreateDraft: () => void
  onSaveDraft: () => void
  onSubmitReport: () => void
}

export function ShiftActions({
  hasReport,
  isDraft,
  isOwner,
  isSaving,
  isSubmitting,
  revenueEntered,
  lines = [],
  onCreateDraft,
  onSaveDraft,
  onSubmitReport,
}: ShiftActionsProps) {
  const [showConfirm, setShowConfirm] = useState(false)

  if (!hasReport) {
    return (
      <div className="bg-gradient-to-r from-coffee-900 to-coffee-800 p-5 sm:p-6 rounded-2xl text-cream-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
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
          className="inline-flex items-center justify-center gap-2 px-6 min-h-[48px] rounded-xl bg-amber-400 text-coffee-950 text-sm font-extrabold hover:bg-amber-300 transition-all shadow-md cursor-pointer disabled:opacity-50 shrink-0"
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

  const negativeItems = lines.filter((l) => l.closing_qty < 0)
  const wasteItems = lines.filter((l) => l.waste_qty > 0 || l.calibration_qty > 0)

  return (
    <>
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
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[48px] rounded-xl border-2 border-coffee-700 text-coffee-900 bg-white text-xs sm:text-sm font-bold hover:bg-cream-100 transition-all shadow-xs disabled:opacity-50 cursor-pointer"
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
            className="inline-flex items-center justify-center gap-2 px-7 min-h-[48px] rounded-xl bg-coffee-900 text-cream-50 text-sm sm:text-base font-extrabold hover:bg-coffee-950 transition-all shadow-md hover:shadow-lg disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Send className="w-5 h-5 text-amber-400" />
            )}
            Periksa &amp; Kirim Laporan
          </button>
        </div>
      </div>

      {/* Confirmation Modal using Radix Dialog */}
      <Dialog open={showConfirm} onOpenChange={setShowConfirm}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-serif text-xl">
              <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-900">
                <AlertTriangle className="w-5 h-5 text-amber-700" />
              </span>
              Kirim Laporan Shift Resmi?
            </DialogTitle>
            <DialogDescription className="text-xs text-coffee-700">
              Periksa ringkasan di bawah. Setelah dikirim, laporan akan dikunci dan dicatat ke jurnal stok.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            {/* Warning if negative */}
            {negativeItems.length > 0 && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-950 text-xs font-medium space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  Perhatian: {negativeItems.length} item memiliki stok akhir minus!
                </div>
                <p className="text-[11px] text-red-800">
                  Pastikan angka terpakai atau kalibrasi tidak melebihi stok yang ada sebelum mengirim.
                </p>
              </div>
            )}

            {/* Shift Items Summary */}
            <div>
              <div className="text-xs font-bold text-coffee-900 mb-1.5 flex items-center justify-between">
                <span>Ringkasan Stok Akhir ({lines.length} item)</span>
                {wasteItems.length > 0 && (
                  <span className="text-[11px] text-amber-800 font-semibold">
                    {wasteItems.length} item ada waste/kalibrasi
                  </span>
                )}
              </div>
              <div className="max-h-52 overflow-y-auto space-y-1 rounded-xl border border-cream-200 p-2 bg-cream-50/50">
                {lines.map((l) => (
                  <div
                    key={l.item_id}
                    className="flex justify-between items-center text-xs p-2 rounded-lg bg-white border border-cream-100"
                  >
                    <span className="font-semibold text-coffee-950 truncate max-w-[200px]">
                      {l.item_name || l.item_code}
                    </span>
                    <span
                      className={`font-mono font-bold shrink-0 ${
                        l.closing_qty < 0 ? 'text-red-700' : 'text-coffee-900'
                      }`}
                    >
                      Akhir {l.closing_qty} {l.unit_symbol}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Revenue Status */}
            <div
              className={`p-3 rounded-xl border flex items-center justify-between text-xs font-semibold ${
                revenueEntered
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-amber-50 border-amber-200 text-amber-950'
              }`}
            >
              <div className="flex items-center gap-2">
                {revenueEntered ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                )}
                <span>Setoran Omzet Kasir</span>
              </div>
              <span>{revenueEntered ? 'Sudah dicatat' : 'Belum diisi'}</span>
            </div>
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setShowConfirm(false)}
              disabled={isSubmitting}
              className="px-4 min-h-[44px] rounded-xl border border-cream-300 text-xs sm:text-sm font-semibold text-coffee-800 bg-white hover:bg-cream-100 transition-colors cursor-pointer text-center"
            >
              Periksa Lagi
            </button>
            <button
              type="button"
              onClick={() => {
                setShowConfirm(false)
                onSubmitReport()
              }}
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 px-6 min-h-[44px] rounded-xl bg-coffee-900 text-cream-50 text-xs sm:text-sm font-bold hover:bg-coffee-950 shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Mengirim...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4 text-amber-400" />
                  Ya, Kirim Laporan
                </>
              )}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
