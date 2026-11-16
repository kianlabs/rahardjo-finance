import { Lock } from 'lucide-react'

export function ShiftRevenueLockedNotice() {
  return (
    <div className="bg-cream-50 p-4 rounded-xl border border-cream-200">
      <h3 className="text-xs font-semibold text-coffee-950 mb-2">Omzet Shift</h3>
      <div className="flex items-center gap-2 text-xs text-coffee-700 bg-cream-100/70 p-3 rounded-lg border border-cream-200">
        <Lock className="w-4 h-4 shrink-0 text-coffee-600" />
        <span>Omzet hanya dapat dilihat Admin.</span>
      </div>
    </div>
  )
}
