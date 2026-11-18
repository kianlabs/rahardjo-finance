import { Edit2 } from 'lucide-react'
import type { MonthlyItemUsage } from '../../lib/monthly/types'
import { MonthlyStatusBadge } from './MonthlyStatusBadge'

interface MonthlyUsageRowProps {
  item: MonthlyItemUsage
  onEdit?: (item: MonthlyItemUsage) => void
}

export function MonthlyUsageRow({ item, onEdit }: MonthlyUsageRowProps) {
  const percentText = item.percentageOfLimit !== null ? `${item.percentageOfLimit}%` : '-'
  const limitText = item.monthlyUsageLimit !== null ? `${item.monthlyUsageLimit} ${item.unitSymbol}` : '-'
  const threshText = item.monthlyWarningThreshold !== null ? `${item.monthlyWarningThreshold} ${item.unitSymbol}` : '-'

  return (
    <tr className="border-b border-neutral-200 hover:bg-neutral-100/50 transition-colors text-xs text-coffee-900">
      <td className="py-3 px-3">
        <div className="font-semibold text-coffee-950">{item.itemName}</div>
        <div className="text-[10px] text-coffee-600">{item.itemCode}</div>
      </td>
      <td className="py-3 px-3 text-coffee-700">{item.categoryName}</td>
      <td className="py-3 px-3 text-right">{item.soldQty} <span className="text-[10px] text-coffee-600">{item.unitSymbol}</span></td>
      <td className="py-3 px-3 text-right">{item.calibrationQty} <span className="text-[10px] text-coffee-600">{item.unitSymbol}</span></td>
      <td className="py-3 px-3 text-right text-coffee-600">{item.wasteQty} <span className="text-[10px] text-coffee-600">{item.unitSymbol}</span></td>
      <td className="py-3 px-3 text-right font-semibold text-coffee-950">
        {item.totalUsage} <span className="text-[10px] font-normal text-coffee-600">{item.unitSymbol}</span>
      </td>
      <td className="py-3 px-3 text-right">{limitText}</td>
      <td className="py-3 px-3 text-right">{threshText}</td>
      <td className="py-3 px-3 text-right font-medium">{percentText}</td>
      <td className="py-3 px-3 text-center">
        <MonthlyStatusBadge status={item.status} />
      </td>
      {onEdit && (
      <td className="py-3 px-3 text-center">
        <button
          type="button"
          onClick={() => onEdit(item)}
          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-coffee-800 hover:text-coffee-950 hover:bg-neutral-100 rounded-md transition-colors"
          title="Atur Batas Bulanan"
        >
          <Edit2 className="w-3 h-3" />
          <span>Atur</span>
        </button>
      </td>
      )}
    </tr>
  )
}
