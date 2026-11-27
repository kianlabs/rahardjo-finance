import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ShiftStepper, type ShiftStep } from './ShiftStepper'

interface ShiftProgressCardProps {
  fullName?: string
  isAdmin: boolean
  steps: ShiftStep[]
}

export function ShiftProgressCard({ fullName, isAdmin, steps }: ShiftProgressCardProps) {
  const displayName = fullName || 'Barista incharge'
  return (
    <Card className="gap-4">
      <CardHeader className="max-sm:grid-cols-1">
        <CardTitle>Laporan shift bar</CardTitle>
        <CardDescription>
          {isAdmin
            ? 'Catat stok masuk dari gudang, pemakaian, kalibrasi, bahan rusak, dan setoran omzet shift Anda.'
            : 'Catat stok masuk dari gudang, pemakaian, kalibrasi, dan bahan rusak shift Anda.'}
        </CardDescription>
        <CardAction className="hidden sm:flex sm:items-center sm:gap-2">
          <span className="flex size-9 items-center justify-center rounded-full bg-muted text-sm font-medium">
            {displayName.charAt(0).toUpperCase()}
          </span>
          <span className="grid text-right sm:text-left">
            <span className="text-sm font-medium leading-tight">{displayName}</span>
            <span className="text-xs text-muted-foreground">{isAdmin ? 'Administrator' : 'Barista'}</span>
          </span>
        </CardAction>
      </CardHeader>
      <CardContent>
        <ShiftStepper steps={steps} />
      </CardContent>
    </Card>
  )
}
