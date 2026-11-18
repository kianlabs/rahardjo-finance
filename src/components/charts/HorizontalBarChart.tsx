import { Bar, BarChart, CartesianGrid, Cell, LabelList, XAxis, YAxis } from 'recharts'

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { formatRupiah } from '@/lib/finance/money'
import { formatRupiahCompact } from './format'

export interface BarDatum {
  key: string
  label: string
  value: number
  color: string
}

interface HorizontalBarChartProps {
  data: BarDatum[]
  formatValue?: (value: number) => string
  formatAxis?: (value: number) => string
}

export function HorizontalBarChart({
  data,
  formatValue = formatRupiah,
  formatAxis = formatRupiahCompact,
}: HorizontalBarChartProps) {
  const config: ChartConfig = { value: { label: 'Nilai' } }
  const height = Math.max(160, data.length * 44)

  return (
    <ChartContainer config={config} className="aspect-auto w-full" style={{ height }}>
      <BarChart data={data} layout="vertical" margin={{ left: 0, right: 64 }}>
        <CartesianGrid horizontal={false} />
        <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={formatAxis} />
        <YAxis
          type="category"
          dataKey="label"
          tickLine={false}
          axisLine={false}
          width={150}
          tick={{ fontSize: 12 }}
        />
        <ChartTooltip
          cursor={false}
          content={<ChartTooltipContent hideLabel formatter={(value, _name, item) => (
            <div className="flex w-full items-center gap-2">
              <span className="size-2.5 rounded-[2px]" style={{ backgroundColor: item.payload?.color }} />
              <span className="text-muted-foreground">{item.payload?.label}</span>
              <span className="ml-auto pl-4 font-medium num">{formatValue(Number(value))}</span>
            </div>
          )} />}
        />
        <Bar dataKey="value" radius={4} maxBarSize={28}>
          {data.map((datum) => (
            <Cell key={datum.key} fill={datum.color} />
          ))}
          <LabelList
            dataKey="value"
            position="right"
            className="fill-foreground text-xs"
            formatter={(value: unknown) => formatAxis(Number(value))}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}
