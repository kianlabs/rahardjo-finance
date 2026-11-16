import { AlertCircle, CheckCircle, Info, Lock } from 'lucide-react'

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
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="flex items-center gap-2.5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          <CheckCircle className="w-5 h-5 shrink-0 text-emerald-600" />
          <span className="font-medium">{successMessage}</span>
        </div>
      )}

      {isOtherUser && (
        <div className="flex items-center gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-sm">
          <Lock className="w-5 h-5 shrink-0 text-amber-700" />
          <span>Laporan ini milik barista lain (mode hanya baca).</span>
        </div>
      )}

      {isSubmitted && (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-sm">
          <Info className="w-5 h-5 shrink-0 text-amber-700 mt-0.5" />
          <div>
            <p className="font-medium">
              Laporan telah disubmit{submittedAt ? ` pada ${new Date(submittedAt).toLocaleString('id-ID')}` : ''}.
            </p>
            <p className="text-xs text-amber-800 mt-0.5">
              Koreksi laporan yang sudah disubmit belum tersedia.
            </p>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 p-2.5 rounded-lg bg-cream-100 border border-cream-200 text-coffee-700 text-xs">
        <Info className="w-4 h-4 shrink-0 text-coffee-600" />
        <span>
          Catatan per-item rusak/kedaluwarsa dan data pendapatan belum tersedia pada skema database. Gunakan kolom catatan umum jika diperlukan.
        </span>
      </div>
    </div>
  )
}
