import { useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react'
import { useTable, type RowData, type SortingState } from '@tanstack/react-table'

import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { EmptyState } from '@/components/ui/states'
import { cn } from '@/lib/utils'
import { DataTablePagination } from './DataTablePagination'
import { dataTableFeatures, type DataTableColumn } from './features'

interface DataTableProps<TData extends RowData> {
  columns: DataTableColumn<TData>[]
  data: TData[]
  searchPlaceholder?: string
  toolbar?: ReactNode
  emptyTitle?: string
  emptyDescription?: string
  pageSize?: number
  initialSorting?: SortingState
  getRowClassName?: (row: TData) => string | undefined
}

export function DataTable<TData extends RowData>({
  columns,
  data,
  searchPlaceholder,
  toolbar,
  emptyTitle = 'Tidak ada data',
  emptyDescription,
  pageSize = 10,
  initialSorting = [],
  getRowClassName,
}: DataTableProps<TData>) {
  const [globalFilter, setGlobalFilter] = useState('')
  const table = useTable({
    features: dataTableFeatures,
    columns,
    data,
    globalFilterFn: 'includesString',
    initialState: { sorting: initialSorting, pagination: { pageIndex: 0, pageSize } },
    state: { globalFilter },
    onGlobalFilterChange: setGlobalFilter,
  })
  const rows = table.getRowModel().rows

  return (
    <div className="grid gap-3">
      {(searchPlaceholder || toolbar) && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {searchPlaceholder && (
            <div className="relative sm:max-w-xs sm:flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={globalFilter}
                onChange={(e) => {
                  setGlobalFilter(e.target.value)
                  table.setPageIndex(0)
                }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="h-11 pl-8 text-base md:h-9 md:text-sm"
              />
            </div>
          )}
          {toolbar && <div className="flex flex-wrap items-center gap-2 sm:ml-auto">{toolbar}</div>}
        </div>
      )}

      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/50">
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id} className="hover:bg-transparent">
                {group.headers.map((header) => {
                  const canSort = header.column.getCanSort()
                  const sorted = header.column.getIsSorted()
                  const SortIcon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown
                  const align = (header.column.columnDef.meta as { align?: 'right' } | undefined)?.align
                  return (
                    <TableHead
                      key={header.id}
                      className={cn('h-10 text-xs font-medium', align === 'right' && 'text-right')}
                      aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex min-h-9 items-center gap-1 hover:text-foreground"
                        >
                          <table.FlexRender header={header} />
                          <SortIcon className={cn('size-3.5', !sorted && 'opacity-40')} aria-hidden="true" />
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columns.length} className="p-4">
                  <EmptyState
                    title={globalFilter ? 'Tidak ada hasil' : emptyTitle}
                    description={globalFilter ? `Tidak ada data yang cocok dengan "${globalFilter}".` : emptyDescription}
                    className="border-0"
                  />
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id} className={getRowClassName?.(row.original)}>
                  {row.getAllCells().map((cell) => {
                    const align = (cell.column.columnDef.meta as { align?: 'right' } | undefined)?.align
                    return (
                      <TableCell key={cell.id} className={cn(align === 'right' && 'text-right num')}>
                        <table.FlexRender cell={cell} />
                      </TableCell>
                    )
                  })}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <DataTablePagination
        pageIndex={table.state.pagination.pageIndex}
        pageCount={table.getPageCount()}
        rowCount={table.getPrePaginatedRowModel().rows.length}
        canPrevious={table.getCanPreviousPage()}
        canNext={table.getCanNextPage()}
        onPrevious={() => table.previousPage()}
        onNext={() => table.nextPage()}
      />
    </div>
  )
}
