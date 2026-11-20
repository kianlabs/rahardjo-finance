import { Label, Pie, PieChart } from 'recharts'

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { cn } from '@/lib/utils'

export interface DonutSlice {
  key: string
  label: string
  value: number
  color: string
}

interface DonutChartProps {
  slices: DonutSlice[]
  centerValue: string
  centerLabel: string
  formatValue?: (value: number) => string
  className?: string
}

export function DonutChart({ slices, centerValue, centerLabel, formatValue = String, className }: DonutChartProps) {
  const config: ChartConfig = Object.fromEntries(
    slices.map((slice) => [slice.key, { label: slice.label, color: slice.color }]),
  )
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)
  const data = slices.filter((s) => s.value > 0).map((s) => ({ ...s, fill: s.color }))

  return (
    <div className={cn('grid grid-cols-[minmax(0,1fr)] gap-4', className)}>
      <ChartContainer config={config} className="mx-auto aspect-square h-[200px] w-[200px]">
        <PieChart>
          <ChartTooltip
            content={<ChartTooltipContent hideLabel nameKey="key" formatter={(v, _n, item) => (
              <div className="flex w-full items-center gap-2">
                <span className="size-2.5 rounded-[2px]" style={{ backgroundColor: item.payload?.fill }} />
                <span className="text-muted-foreground">{item.payload?.label}</span>
                <span className="ml-auto pl-4 font-medium num">{formatValue(Number(v))}</span>
              </div>
            )} />}
          />
          <Pie data={data} dataKey="value" nameKey="key" innerRadius={62} outerRadius={88} strokeWidth={data.length > 1 ? 2 : 0} paddingAngle={data.length > 1 ? 2 : 0}>
            <Label
              content={({ viewBox }) => {
                if (!viewBox || !('cx' in viewBox)) return null
                return (
                  <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                    <tspan x={viewBox.cx} y={viewBox.cy} className="fill-foreground text-lg font-semibold">
                      {centerValue}
                    </tspan>
                    <tspan x={viewBox.cx} y={(viewBox.cy ?? 0) + 20} className="fill-muted-foreground text-xs">
                      {centerLabel}
                    </tspan>
                  </text>
                )
              }}
            />
          </Pie>
        </PieChart>
      </ChartContainer>
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 text-sm">
        {slices.map((slice) => (
          <li key={slice.key} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-[2px]" style={{ backgroundColor: slice.color }} />
            <span className="min-w-0 truncate">{slice.label}</span>
            <span className="ml-auto shrink-0 font-medium num">{formatValue(slice.value)}</span>
            <span className="w-12 text-right text-xs text-muted-foreground num">
              {total > 0 ? `${Math.round((slice.value / total) * 100)}%` : '0%'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
