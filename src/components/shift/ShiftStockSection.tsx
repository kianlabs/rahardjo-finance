import { Lock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { ShiftLineInput } from '@/lib/shift/calc'
import type { ShiftLineChangeHandler } from './shiftLineFields'
import { ShiftTable } from './ShiftTable'

interface ShiftStockSectionProps {
  lines: ShiftLineInput[]
  isReadOnly: boolean
  errorsByItem: Record<string, string>
  onChangeLine: ShiftLineChangeHandler
}

export function ShiftStockSection({ lines, isReadOnly, errorsByItem, onChangeLine }: ShiftStockSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Pemakaian stok bar</CardTitle>
        <CardDescription>
          Stok akhir = stok awal + masuk 1 + masuk 2 − terjual − kalibrasi − rusak/kedaluwarsa. Hanya Terjual yang
          dihitung sebagai penjualan.
        </CardDescription>
        {isReadOnly && (
          <CardAction>
            <Badge variant="outline" icon={<Lock aria-hidden="true" />}>
              Hanya baca
            </Badge>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <ShiftTable lines={lines} isReadOnly={isReadOnly} errorsByItem={errorsByItem} onChangeLine={onChangeLine} />
      </CardContent>
    </Card>
  )
}
