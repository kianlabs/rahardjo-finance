import { CheckCircle2 } from 'lucide-react'

import { WarehouseErrorBanner } from './WarehouseStates'

interface WarehouseAlertBannerProps {
  successMessage: string | null
  onClearSuccess: () => void
  error: string | null
  onRetry: () => void
}

export function WarehouseAlertBanner({
  successMessage,
  onClearSuccess,
  error,
  onRetry,
}: WarehouseAlertBannerProps) {
  if (!successMessage && !error) return null

  return (
    <div className="space-y-3">
      {successMessage && (
        <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 shadow-2xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={onClearSuccess}
            className="text-emerald-700 hover:text-emerald-900 font-semibold cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {error && <WarehouseErrorBanner message={error} onRetry={onRetry} />}
    </div>
  )
}
