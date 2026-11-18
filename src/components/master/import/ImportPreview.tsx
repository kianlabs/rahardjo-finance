import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { COLUMNS_BY_DATASET, DATASET_LABEL, IMPORT_DATASETS, type ImportDataset, type ImportPlan, type ItemImportData, type ImportRowResult, type SheetImportResult } from '@/lib/master/import'

const PREVIEW_COLUMNS: Record<ImportDataset, string[]> = {
  kategori: ['nama'],
  vendor: ['nama', 'kontak', 'telepon'],
  item: ['kode', 'nama', 'kategori', 'satuan'],
}

function sheetOf(plan: ImportPlan, dataset: ImportDataset): SheetImportResult<unknown> {
  return { kategori: plan.categories, vendor: plan.vendors, item: plan.items }[dataset]
}

interface ParsedColumn {
  label: string
  value: (data: ItemImportData) => string
}

const formatNumber = (value: number) => value.toLocaleString('id-ID')

/** Parsed numbers for the item sheet, so a misread "1,500" is visible before saving. */
const ITEM_PARSED_COLUMNS: ParsedColumn[] = [
  { label: 'Stok min', value: (d) => formatNumber(d.minStockAlert) },
  { label: 'Harga acuan', value: (d) => formatNumber(d.defaultUnitCost) },
  { label: 'Batas/bulan', value: (d) => (d.monthlyUsageLimit === null ? '' : formatNumber(d.monthlyUsageLimit)) },
]

function parsedCell(row: ImportRowResult<unknown>, column: ParsedColumn): string {
  if (!row.data) return '—'
  return column.value(row.data as ItemImportData) || '—'
}

function SheetStatus({ sheet }: { sheet: SheetImportResult<unknown> }) {
  if (!sheet.present) return <Badge variant="neutral">Tidak ada di file</Badge>
  if (sheet.canImport) return <Badge variant="good">{sheet.okCount} siap diimpor</Badge>
  return <Badge variant="bad">{sheet.errorCount + sheet.sheetErrors.length} masalah</Badge>
}

function SheetTable({ dataset, sheet }: { dataset: ImportDataset; sheet: SheetImportResult<unknown> }) {
  const labels = new Map(COLUMNS_BY_DATASET[dataset].map((c) => [c.key, c.label]))
  const columns = PREVIEW_COLUMNS[dataset]
  const parsedColumns = dataset === 'item' ? ITEM_PARSED_COLUMNS : []
  if (!sheet.present) return <p className="text-sm text-muted-foreground">Sheet {DATASET_LABEL[dataset]} tidak ada di file ini, jadi dilewati.</p>

  return (
    <div className="grid gap-3">
      {sheet.sheetErrors.map((message) => (
        <p key={message} role="alert" className="text-sm text-danger-foreground">
          {message}
        </p>
      ))}
      {!sheet.canImport && sheet.rows.length > 0 && (
        <p className="text-sm text-muted-foreground">Sheet ini tidak diimpor sampai semua baris benar. Perbaiki file lalu unggah ulang.</p>
      )}
      <div className="max-h-72 overflow-auto rounded-lg border">
        <Table>
          <TableHeader className="sticky top-0 bg-muted">
            <TableRow>
              <TableHead className="w-16">Baris</TableHead>
              {columns.map((key) => (
                <TableHead key={key}>{labels.get(key) ?? key}</TableHead>
              ))}
              {parsedColumns.map((column) => (
                <TableHead key={column.label} className="text-right">
                  {column.label}
                </TableHead>
              ))}
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sheet.rows.map((row) => (
              <TableRow key={row.rowNumber}>
                <TableCell className="num">{row.rowNumber}</TableCell>
                {columns.map((key) => (
                  <TableCell key={key}>{row.fields[key] ?? ''}</TableCell>
                ))}
                {parsedColumns.map((column) => (
                  <TableCell key={column.label} className="num text-right">
                    {parsedCell(row, column)}
                  </TableCell>
                ))}
                <TableCell className="whitespace-normal">
                  {row.status === 'ok' ? (
                    <Badge variant="good">OK</Badge>
                  ) : (
                    <span className="grid gap-1">
                      <Badge variant="bad">Error</Badge>
                      {row.messages.map((message) => (
                        <span key={message} className="text-xs text-danger-foreground">
                          {message}
                        </span>
                      ))}
                    </span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

export function ImportPreview({ plan }: { plan: ImportPlan }) {
  const firstWithData = IMPORT_DATASETS.find((d) => sheetOf(plan, d).present) ?? 'kategori'
  return (
    <Tabs defaultValue={firstWithData} className="gap-3">
      <TabsList className="w-full justify-start overflow-x-auto sm:w-fit">
        {IMPORT_DATASETS.map((dataset) => (
          <TabsTrigger key={dataset} value={dataset} className="gap-2 px-3">
            {DATASET_LABEL[dataset]}
            <SheetStatus sheet={sheetOf(plan, dataset)} />
          </TabsTrigger>
        ))}
      </TabsList>
      {IMPORT_DATASETS.map((dataset) => (
        <TabsContent key={dataset} value={dataset}>
          <SheetTable dataset={dataset} sheet={sheetOf(plan, dataset)} />
        </TabsContent>
      ))}
    </Tabs>
  )
}
