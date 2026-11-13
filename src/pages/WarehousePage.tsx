import { Card } from '../components/common/Card'
import { Package, ArrowDownToLine, History } from 'lucide-react'

export function WarehousePage() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-amber-500/10 text-amber-700 rounded-lg">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-coffee-700 font-medium">Total Item Bahan</p>
              <p className="text-2xl font-bold text-coffee-950">31 Item</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-500/10 text-emerald-700 rounded-lg">
              <ArrowDownToLine className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-coffee-700 font-medium">Penerimaan Terakhir</p>
              <p className="text-2xl font-bold text-coffee-950">Hari Ini</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-coffee-800/10 text-coffee-800 rounded-lg">
              <History className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-coffee-700 font-medium">Status Stok</p>
              <p className="text-2xl font-bold text-emerald-700">Aman</p>
            </div>
          </div>
        </Card>
      </div>

      <Card
        title="Daftar Stok & Bahan Baku"
        subtitle="Struktur antarmuka modul inventaris (Akan terhubung di Phase 3)"
      >
        <div className="py-8 text-center border-2 border-dashed border-cream-200 rounded-lg">
          <Package className="w-10 h-10 text-coffee-600 mx-auto mb-2 opacity-50" />
          <h3 className="text-sm font-semibold text-coffee-950">Modul Gudang & Stok</h3>
          <p className="text-xs text-coffee-600 max-w-sm mx-auto mt-1">
            Halaman ini nantinya akan mengelola tabel mutasi barang masuk (Receiving), batas minimum stok, dan Stock Opname.
          </p>
        </div>
      </Card>
    </div>
  )
}

