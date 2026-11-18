import { cn } from '../../lib/utils'
import { formatRupiahNumber } from '../../lib/finance/money'

/**
 * Angka rupiah ala Stripe: simbol "Rp" lebih ringan dari nilai,
 * digit tabular agar kolom angka sejajar. Untuk nilai negatif,
 * bungkus dengan tanda kurung di pemanggil (format akuntansi).
 */
export function Money({
  value,
  className,
}: {
  value: number
  className?: string
}) {
  return (
    <span className={cn('tabular-nums whitespace-nowrap', className)}>
      <span className="font-normal text-coffee-500">Rp&nbsp;</span>
      {formatRupiahNumber(value)}
    </span>
  )
}
