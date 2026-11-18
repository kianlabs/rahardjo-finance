import { Lock, ShieldCheck, Wallet } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function ShiftRevenueLockedNotice() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Wallet className="size-4 text-muted-foreground" aria-hidden="true" />
          Setoran omzet
        </CardTitle>
        <CardDescription>Terpisah dari pemakaian stok.</CardDescription>
        <CardAction>
          <Badge variant="outline" icon={<Lock aria-hidden="true" />}>
            Khusus Admin
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <p className="flex items-start gap-2 rounded-md bg-muted p-3 text-sm text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Setoran omzet hanya diisi barista yang bertugas selama laporan masih draf. Sesuai SOP, nominal omzet hanya
          bisa dilihat Admin/Owner.
        </p>
      </CardContent>
    </Card>
  )
}
