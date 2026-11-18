import { AlertCircle } from 'lucide-react';

import type { DailyItemRow } from '../../lib/daily/aggregate';

interface DailyItemTableRowProps {
  row: DailyItemRow;
  index: number;
}

export function DailyItemTableRow({ row, index }: DailyItemTableRowProps) {
  const rowBgClass = row.hasMismatch
    ? 'bg-amber-50/80 hover:bg-amber-100/70 border-l-4 border-l-amber-500'
    : 'hover:bg-neutral-100/50';

  return (
    <tr className={`border-b border-neutral-200 text-xs transition-colors ${rowBgClass}`}>
      <td className="px-3 py-2.5 text-coffee-600 text-center font-medium">{index + 1}</td>
      <td className="px-3 py-2.5 font-medium text-coffee-950">
        <div>{row.itemName}</div>
        <div className="text-[10px] text-coffee-600 font-mono">{row.itemCode}</div>
      </td>
      <td className="px-3 py-2.5 text-center text-coffee-700">{row.unitSymbol || '—'}</td>
      <td className="px-3 py-2.5 text-right font-mono text-coffee-900">{row.openingQty}</td>
      <td className="px-3 py-2.5 text-right font-mono text-coffee-900">{row.incoming1Qty}</td>
      <td className="px-3 py-2.5 text-right font-mono text-coffee-900">{row.incoming2Qty}</td>
      <td className="px-3 py-2.5 text-right font-mono text-coffee-900">{row.soldQty}</td>
      <td className="px-3 py-2.5 text-right font-mono text-coffee-900">{row.calibrationQty}</td>
      <td className="px-3 py-2.5 text-right font-mono text-coffee-900">
        <div>{row.wasteQty}</div>
        {row.wasteReasons.map((reason) => (
          <div key={reason} className="text-[10px] text-coffee-700 font-sans">
            {reason}
          </div>
        ))}
      </td>
      <td className="px-3 py-2.5 text-right font-mono font-semibold text-coffee-950">{row.closingQty}</td>
      <td className="px-3 py-2.5 text-center">
        {row.hasMismatch ? (
          <span
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded"
            title={`Closing Shift 1: ${row.shift1ClosingQty} ≠ Opening Shift 2: ${row.shift2OpeningQty}`}
          >
            <AlertCircle className="w-3 h-3 text-amber-600" />
            <span>{row.mismatchMessage}</span>
          </span>
        ) : (
          <span className="text-emerald-700 text-[11px] font-medium">Cocok</span>
        )}
      </td>
    </tr>
  );
}
