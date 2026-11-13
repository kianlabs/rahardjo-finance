import type { WarehouseItem } from '../../types/warehouse'
import { ChevronLeft, ChevronRight, PackageOpen } from 'lucide-react'

interface WarehouseTableProps {
  items: WarehouseItem[]
  totalItemsCount: number
}

export function WarehouseTable({ items, totalItemsCount }: WarehouseTableProps) {
  return (
    <div className="bg-white rounded-xl border border-stone-200/90 shadow-2xs overflow-hidden">
      {/* Container Tabel dengan Scroll Horizontal di Layar Kecil */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-stone-50/80 border-b border-stone-200 text-stone-500 font-semibold uppercase tracking-wider text-[10px]">
              <th className="py-3 px-4">Kode</th>
              <th className="py-3 px-4">Item</th>
              <th className="py-3 px-4">Satuan</th>
              <th className="py-3 px-4 text-right">Stok Akhir</th>
              <th className="py-3 px-4 text-center">Status</th>
              <th className="py-3 px-4 text-right">Harga/Unit</th>
              <th className="py-3 px-4 text-right">Total Nilai</th>
              <th className="py-3 px-4 text-center">Kedaluwarsa</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 text-stone-800">
            {items.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-stone-400">
                  <PackageOpen className="w-8 h-8 mx-auto mb-2 opacity-40 text-stone-500" />
                  <p className="text-xs font-medium text-stone-600">Tidak ada item yang sesuai pencarian atau filter.</p>
                  <p className="text-[11px] text-stone-400 mt-0.5">Coba gunakan kata kunci lain atau reset filter status.</p>
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className="hover:bg-stone-50/70 transition-colors">
                  {/* Kode */}
                  <td className="py-3 px-4 font-mono font-medium text-stone-600">
                    {item.code}
                  </td>

                  {/* Nama Item + Kategori */}
                  <td className="py-3 px-4">
                    <div className="font-semibold text-stone-900">{item.name}</div>
                    <div className="text-[10px] text-stone-400">{item.category}</div>
                  </td>

                  {/* Satuan */}
                  <td className="py-3 px-4 text-stone-600">{item.unit}</td>

                  {/* Stok Akhir */}
                  <td className="py-3 px-4 text-right font-bold text-stone-900">
                    {item.currentStock.toLocaleString('id-ID')}
                  </td>

                  {/* Status Badge */}
                  <td className="py-3 px-4 text-center">
                    {item.status === 'aman' && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Aman
                      </span>
                    )}
                    {item.status === 'restock' && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                        Perlu Restock
                      </span>
                    )}
                    {item.status === 'habis' && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200">
                        Habis
                      </span>
                    )}
                  </td>

                  {/* Harga/Unit */}
                  <td className="py-3 px-4 text-right text-stone-600">
                    Rp {item.pricePerUnit.toLocaleString('id-ID')} / {item.unit}
                  </td>

                  {/* Total Nilai */}
                  <td className="py-3 px-4 text-right font-semibold text-stone-900">
                    Rp {item.totalValue.toLocaleString('id-ID')}
                  </td>

                  {/* Kedaluwarsa */}
                  <td className="py-3 px-4 text-center text-stone-500">
                    {item.expiryDate ? (
                      <span className="text-amber-700 font-medium">{item.expiryDate}</span>
                    ) : (
                      <span className="text-stone-300">-</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar persis Mockup */}
      <div className="px-4 py-3 bg-stone-50/50 border-t border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500">
        <div>
          Menampilkan <span className="font-semibold text-stone-800">{items.length}</span> dari{' '}
          <span className="font-semibold text-stone-800">{totalItemsCount}</span> item (Data Simulasi)
        </div>

        {/* Kontrol Navigasi Halaman Pagination */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="w-7 h-7 flex items-center justify-center rounded-md border border-stone-200 bg-white text-stone-500 hover:bg-stone-50 disabled:opacity-40 cursor-pointer"
            disabled
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="w-7 h-7 flex items-center justify-center rounded-md bg-coffee-950 text-white font-semibold text-xs shadow-xs"
          >
            1
          </button>
          <button
            type="button"
            className="w-7 h-7 flex items-center justify-center rounded-md border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 text-xs cursor-pointer"
          >
            2
          </button>
          <button
            type="button"
            className="w-7 h-7 flex items-center justify-center rounded-md border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 text-xs cursor-pointer"
          >
            3
          </button>
          <span className="px-1 text-stone-400">...</span>
          <button
            type="button"
            className="w-7 h-7 flex items-center justify-center rounded-md border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 text-xs cursor-pointer"
          >
            5
          </button>
          <button
            type="button"
            className="w-7 h-7 flex items-center justify-center rounded-md border border-stone-200 bg-white text-stone-500 hover:bg-stone-50 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}

