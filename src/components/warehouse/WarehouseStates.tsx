import { AlertCircle, Loader2, PackageOpen, RefreshCw } from 'lucide-react'

export function WarehouseLoadingState() {
  return (
    <div className="bg-white rounded-xl border border-neutral-200/90 p-12 text-center shadow-2xs">
      <Loader2 className="w-8 h-8 mx-auto animate-spin text-coffee-800 mb-3" />
      <p className="text-sm font-semibold text-coffee-900">Memuat data inventaris gudang...</p>
      <p className="text-xs text-coffee-600 mt-1">Mengambil saldo stok dari server Supabase</p>
    </div>
  )
}

export function WarehouseEmptyState({ onAddItem }: { onAddItem?: () => void }) {
  return (
    <div className="bg-white rounded-xl border border-neutral-200/90 p-12 text-center shadow-2xs">
      <PackageOpen className="w-12 h-12 mx-auto text-coffee-500 mb-3 opacity-60" />
      <h3 className="text-sm font-bold text-coffee-900">Stok Belum Tersedia</h3>
      <p className="text-xs text-coffee-700 mt-1 max-w-md mx-auto">
        Belum ada data stok. Stok awal diisi dari stock opname bersama.
      </p>
      {onAddItem && (
        <button
          type="button"
          onClick={onAddItem}
          className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-lg bg-coffee-950 hover:bg-coffee-900 text-cream-50 text-xs font-semibold cursor-pointer transition-colors"
        >
          Tambah Bahan Baku
        </button>
      )}
    </div>
  )
}

interface WarehouseErrorBannerProps {
  message: string
  onRetry: () => void
}

export function WarehouseErrorBanner({ message, onRetry }: WarehouseErrorBannerProps) {
  return (
    <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-3 shadow-2xs">
      <div className="flex items-center gap-2">
        <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
        <span>{message}</span>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold transition-colors cursor-pointer shrink-0"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>Coba Lagi</span>
      </button>
    </div>
  )
}
