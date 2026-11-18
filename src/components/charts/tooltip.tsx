import type { ReactNode } from 'react'

import type { ChartConfig } from '@/components/ui/chart'
import { formatRupiah } from '@/lib/finance/money'

interface TooltipItem {
  color?: string
  payload?: { fill?: string }
}

/** Tooltip row formatter: colored marker, series label and a Rupiah value. */
export function rupiahTooltip(config: ChartConfig, format: (value: number) => string = formatRupiah) {
  return function formatTooltipRow(value: unknown, name: unknown, item: TooltipItem): ReactNode {
    const key = String(name)
    const label = config[key]?.label ?? key
    const color = item.payload?.fill ?? item.color
    return (
      <div className="flex w-full items-center gap-2">
        <span className="size-2.5 shrink-0 rounded-[2px]" style={{ backgroundColor: color }} />
        <span className="text-muted-foreground">{label}</span>
        <span className="ml-auto pl-4 font-medium text-foreground num">{format(Number(value))}</span>
      </div>
    )
  }
}
