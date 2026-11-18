import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import type { BudgetLineRow } from '@/lib/finance/api'
import { formatRupiahCompact } from './format'
import { rupiahTooltip } from './tooltip'

const config = {
  plannedAmount: { label: 'Rencana', color: 'var(--chart-5)' },
  actualAmount: { label: 'Realisasi', color: 'var(--chart-1)' },
} satisfies ChartConfig

export function BudgetVsActualChart({ lines }: { lines: BudgetLineRow[] }) {
  return (
    <ChartContainer config={config} className="aspect-auto h-[260px] w-full">
      <BarChart data={lines} margin={{ left: 4, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="categoryName"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          interval={0}
          tickFormatter={(value: string) => (value.length > 12 ? `${value.slice(0, 11)}…` : value)}
        />
        <YAxis tickLine={false} axisLine={false} width={72} tickFormatter={formatRupiahCompact} />
        <ChartTooltip content={<ChartTooltipContent formatter={rupiahTooltip(config)} />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar dataKey="plannedAmount" fill="var(--color-plannedAmount)" radius={[4, 4, 0, 0]} maxBarSize={28} />
        <Bar dataKey="actualAmount" fill="var(--color-actualAmount)" radius={[4, 4, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ChartContainer>
  )
}
