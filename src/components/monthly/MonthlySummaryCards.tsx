import { AlertCircle, AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react'
import { KpiCard } from '@/components/common/KpiCard'
import type { MonthlySummary } from '@/lib/monthly/types'

interface MonthlySummaryCardsProps {
  summary: MonthlySummary
}

export function MonthlySummaryCards({ summary }: MonthlySummaryCardsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        label="Melewati batas"
        value={summary.overLimitCount}
        icon={AlertCircle}
        tone={summary.overLimitCount > 0 ? 'bad' : 'neutral'}
        hint="Item melampaui batas bulanan"
      />
      <KpiCard
        label="Peringatan"
        value={summary.warningCount}
        icon={AlertTriangle}
        tone={summary.warningCount > 0 ? 'warn' : 'neutral'}
        hint="Item mencapai ambang peringatan"
      />
      <KpiCard label="Aman" value={summary.safeCount} icon={CheckCircle2} tone="good" hint="Item dalam batas normal" />
      <KpiCard
        label="Belum ada batas"
        value={summary.noLimitCount}
        icon={HelpCircle}
        hint="Item belum ditentukan batasnya"
      />
    </div>
  )
}
