interface WarehouseTablePaginationProps {
  displayedCount: number
  totalCount: number
}

export function WarehouseTablePagination({
  displayedCount,
  totalCount,
}: WarehouseTablePaginationProps) {
  return (
    <div className="px-4 py-3 bg-stone-50/50 border-t border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500">
      <div>
        Menampilkan <span className="font-semibold text-stone-800">{displayedCount}</span> dari{' '}
        <span className="font-semibold text-stone-800">{totalCount}</span> item terdaftar
      </div>
      <div className="text-[11px] text-stone-400">
        Data stok realtime tersinkronisasi database
      </div>
    </div>
  )
}
