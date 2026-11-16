import { AlertTriangle, AlertCircle, HelpCircle, CheckCircle2 } from 'lucide-react'
import type { MonthlySummary } from '../../lib/monthly/types'

interface MonthlySummaryCardsProps {
  summary: MonthlySummary
}

export function MonthlySummaryCards({ summary }: MonthlySummaryCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-red-50 border border-red-200 rounded-xl p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-status-red">
            Melewati Batas
          </span>
          <AlertCircle className="w-5 h-5 text-status-red" />
        </div>
        <p className="mt-2 text-2xl font-bold text-status-red">{summary.overLimitCount}</p>
        <p className="mt-1 text-xs text-red-700">Item melampaui batas bulanan</p>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-status-amber">
            Peringatan
          </span>
          <AlertTriangle className="w-5 h-5 text-status-amber" />
        </div>
        <p className="mt-2 text-2xl font-bold text-status-amber">{summary.warningCount}</p>
        <p className="mt-1 text-xs text-amber-700">Item mendekati batas toleransi</p>
      </div>

      <div className="bg-cream-50 border border-cream-200 rounded-xl p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-coffee-700">
            Belum Ada Batas
          </span>
          <HelpCircle className="w-5 h-5 text-coffee-600" />
        </div>
        <p className="mt-2 text-2xl font-bold text-coffee-950">{summary.noLimitCount}</p>
        <p className="mt-1 text-xs text-coffee-600">Item belum ditentukan batasnya</p>
      </div>

      <div className="bg-green-50 border border-green-200 rounded-xl p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-status-green">
            Kondisi Aman
          </span>
          <CheckCircle2 className="w-5 h-5 text-status-green" />
        </div>
        <p className="mt-2 text-2xl font-bold text-status-green">{summary.safeCount}</p>
        <p className="mt-1 text-xs text-green-700">Item dalam batas normal</p>
      </div>
    </div>
  )
}
