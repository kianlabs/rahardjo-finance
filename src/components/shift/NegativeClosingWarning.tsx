import { AlertTriangle } from 'lucide-react'

interface NegativeClosingWarningProps {
  value: number
  unit?: string
}

export function NegativeClosingWarning({ value, unit }: NegativeClosingWarningProps) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-md border border-danger-border bg-danger-soft p-3 text-sm text-danger-foreground"
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>
        Stok akhir minus (<span className="num">{value} {unit}</span>). Terjual, kalibrasi, atau rusak melebihi stok yang
        tersedia.
      </span>
    </p>
  )
}
