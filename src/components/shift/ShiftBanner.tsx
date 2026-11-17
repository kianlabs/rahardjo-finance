import { AlertTriangle, CheckCircle2, Lock, ShieldCheck } from 'lucide-react'

interface ShiftBannerProps {
  status?: string | null
  submittedAt?: string | null
  isOtherUser?: boolean
  error?: string | null
  successMessage?: string | null
}

export function ShiftBanner({
  status,
  submittedAt,
  isOtherUser,
  error,
  successMessage,
}: ShiftBannerProps) {
  const isSubmitted = status === 'SUBMITTED' || status === 'LOCKED'

  return (
    <div className="space-y-3">
      {error && (
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm shadow-xs animate-in fade-in duration-200">
          <AlertTriangle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
          <div>
            <p className="font-semibold text-xs text-red-950 uppercase tracking-wide">Peringatan</p>
            <p className="font-medium text-xs sm:text-sm mt-0.5 text-red-900">{error}</p>
          </div>
        </div>
      )}

      {successMessage && (
        <div className="flex items-center gap-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm shadow-xs animate-in fade-in duration-200">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          <div>
            <p className="font-semibold text-xs text-emerald-950 uppercase tracking-wide">Sukses</p>
            <p className="font-medium text-xs sm:text-sm mt-0.5 text-emerald-900">{successMessage}</p>
          </div>
        </div>
      )}

      {isOtherUser && (
        <div className="flex items-center gap-3 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm shadow-xs">
          <Lock className="w-5 h-5 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold text-xs text-amber-950 uppercase tracking-wide">Mode Hanya Baca</p>
            <p className="text-xs sm:text-sm text-amber-900 mt-0.5">
              Laporan shift ini sedang atau telah diisi oleh barista lain. Anda dapat melihat data tetapi tidak dapat mengubah draf.
            </p>
          </div>
        </div>
      )}

      {isSubmitted && (
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-gradient-to-r from-coffee-50 to-cream-100 border border-coffee-200 text-coffee-900 text-sm shadow-xs">
          <ShieldCheck className="w-5 h-5 shrink-0 text-coffee-700 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-bold text-xs uppercase tracking-wide text-coffee-950">
              Laporan Telah Disubmit Resmi
              {submittedAt && (
                <span className="font-normal lowercase ml-1 text-coffee-700">
                  ({new Date(submittedAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })})
                </span>
              )}
            </p>
            <p className="text-xs text-coffee-800">
              {status === 'LOCKED'
                ? 'Laporan ini telah dikunci permanen oleh sistem.'
                : 'Data stok dan omzet telah dibukukan ke jurnal inventaris. Koreksi hanya dapat diajukan melalui Admin.'}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
