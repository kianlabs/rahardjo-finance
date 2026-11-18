interface WarehouseTablePaginationProps {
  displayedCount: number
  totalCount: number
}

export function WarehouseTablePagination({
  displayedCount,
  totalCount,
}: WarehouseTablePaginationProps) {
  return (
    <div className="px-4 py-3 bg-cream-50/50 border-t border-cream-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-coffee-600">
      <div>
        Menampilkan <span className="font-semibold text-coffee-900">{displayedCount}</span> dari{' '}
        <span className="font-semibold text-coffee-900">{totalCount}</span> item terdaftar
      </div>
      <div className="text-[11px] text-coffee-500">
        Data stok realtime tersinkronisasi database
      </div>
    </div>
  )
}
