import { Lock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { ShiftLineInput } from '@/lib/shift/calc'
import type { ShiftLineChangeHandler } from './shiftLineFields'
import { ShiftTable } from './ShiftTable'

interface ShiftStockSectionProps {
  lines: ShiftLineInput[]
  isReadOnly: boolean
  canEditOpening?: boolean
  openingHint?: string
  errorsByItem: Record<string, string>
  onChangeLine: ShiftLineChangeHandler
}

export function ShiftStockSection({
  lines,
  isReadOnly,
  canEditOpening = false,
  openingHint,
  errorsByItem,
  onChangeLine,
}: ShiftStockSectionProps) {
  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader className="px-4 sm:px-6">
        <CardTitle>Pemakaian stok bar</CardTitle>
        <CardDescription>
          Stok akhir = stok awal + masuk − terjual − kalibrasi − rusak/kedaluwarsa. Stok awal hanya bisa diisi di awal
          bulan; setelah itu otomatis dan terkunci. Kalibrasi dan rusak/kedaluwarsa bersifat opsional.
        </CardDescription>
        {isReadOnly && (
          <CardAction>
            <Badge variant="outline" icon={<Lock aria-hidden="true" />}>
              Hanya baca
            </Badge>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="px-3 sm:px-6">
        <ShiftTable
          lines={lines}
          isReadOnly={isReadOnly}
          canEditOpening={canEditOpening}
          openingHint={openingHint}
          errorsByItem={errorsByItem}
          onChangeLine={onChangeLine}
        />
      </CardContent>
    </Card>
  )
}
