import { AlertCircle, CheckCircle } from 'lucide-react'

interface ShiftRevenueHeaderProps {
  revenueEntered: boolean
}

export function ShiftRevenueHeader({ revenueEntered }: ShiftRevenueHeaderProps) {
  return (
    <div className="flex items-center justify-between">
      <h3 className="text-xs font-semibold text-coffee-950">Omzet Shift</h3>
      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] rounded-md font-medium ${
        revenueEntered ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
      }`}>
        {revenueEntered ? <CheckCircle className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
        {revenueEntered ? 'Omzet sudah diisi' : 'Omzet belum diisi'}
      </span>
    </div>
  )
}
