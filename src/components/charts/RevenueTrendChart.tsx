import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from 'recharts'

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import type { MonthTrendPoint } from '@/queries/finance'
import { formatMonthShort, formatRupiahCompact } from './format'
import { rupiahTooltip } from './tooltip'

const config = {
  revenue: { label: 'Pendapatan kotor', color: 'var(--chart-1)' },
  actualHpp: { label: 'HPP aktual', color: 'var(--chart-4)' },
  grossProfit: { label: 'Laba kotor', color: 'var(--chart-2)' },
} satisfies ChartConfig

interface RevenueTrendChartProps {
  points: MonthTrendPoint[]
}

export function RevenueTrendChart({ points }: RevenueTrendChartProps) {
  const data = points.map((point) => ({ ...point, label: formatMonthShort(point.yearMonth) }))

  return (
    <ChartContainer config={config} className="aspect-auto h-[260px] w-full">
      <ComposedChart data={data} margin={{ left: 4, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={72}
          tickFormatter={(value: number) => formatRupiahCompact(value)}
        />
        <ChartTooltip content={<ChartTooltipContent formatter={rupiahTooltip(config)} />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar dataKey="revenue" fill="var(--color-revenue)" radius={[4, 4, 0, 0]} maxBarSize={32} />
        <Bar dataKey="actualHpp" fill="var(--color-actualHpp)" radius={[4, 4, 0, 0]} maxBarSize={32} />
        <Line
          dataKey="grossProfit"
          type="monotone"
          stroke="var(--color-grossProfit)"
          strokeWidth={2}
          dot={{ r: 3 }}
          connectNulls={false}
        />
      </ComposedChart>
    </ChartContainer>
  )
}
