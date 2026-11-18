import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { StocktakeBalanceOption } from '@/lib/data/stocktake'
import { formatQty } from './stocktakeFormat'

interface StocktakeCountTableProps {
  lines: StocktakeBalanceOption[]
  counted: Record<string, string>
  disabled: boolean
  onCountChange: (itemId: string, value: string) => void
}

export function StocktakeCountTable({ lines, counted, disabled, onCountChange }: StocktakeCountTableProps) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Item</TableHead>
            <TableHead className="text-right">Stok sistem</TableHead>
            <TableHead className="text-right">Hasil hitung</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lines.map((line) => (
            <TableRow key={line.itemId}>
              <TableCell>
                <div className="font-medium">{line.itemName}</div>
                <div className="text-xs text-muted-foreground">
                  {line.itemCode} · {line.baseUnit}
                </div>
              </TableCell>
              <TableCell className="num text-right">{formatQty(line.systemQty)}</TableCell>
              <TableCell className="text-right">
                <Input
                  type="number"
                  min="0"
                  step="0.001"
                  inputMode="decimal"
                  value={counted[line.itemId] ?? ''}
                  onChange={(event) => onCountChange(line.itemId, event.target.value)}
                  disabled={disabled}
                  className="num ml-auto w-28 text-right text-base md:text-sm"
                  aria-label={`Hasil hitung ${line.itemName}`}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
