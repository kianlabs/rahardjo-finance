import { Card } from '../common/Card';
import { DailyItemTableRow } from './DailyItemTableRow';
import type { DailyItemRow } from '../../lib/daily/aggregate';

interface DailyItemTableProps {
  items: DailyItemRow[];
}

export function DailyItemTable({ items }: DailyItemTableProps) {
  return (
    <Card
      title="Rekapitulasi Stok Bahan Baku Harian"
      subtitle="Kalkulasi stok dari shift final: Stok Awal + Tambahan Gudang - Pemakaian Terjual - Kalibrasi Mesin - Tumpah/Basi = Sisa Fisik Akhir"
    >
      <div className="overflow-x-auto -mx-5 md:-mx-6">
        <table className="w-full text-left border-collapse min-w-[820px]">
          <thead>
            <tr className="bg-cream-100 text-coffee-900 text-xs font-bold border-y border-cream-200">
              <th className="px-3 py-2.5 text-center w-10">No</th>
              <th className="px-3 py-2.5">Bahan Baku</th>
              <th className="px-3 py-2.5 text-center">Satuan</th>
              <th className="px-3 py-2.5 text-right">Stok Awal</th>
              <th className="px-3 py-2.5 text-right">Tambahan Gudang 1</th>
              <th className="px-3 py-2.5 text-right">Tambahan Gudang 2</th>
              <th className="px-3 py-2.5 text-right">Pemakaian Terjual</th>
              <th className="px-3 py-2.5 text-right">Kalibrasi Mesin</th>
              <th className="px-3 py-2.5 text-right">Tumpah / Basi</th>
              <th className="px-3 py-2.5 text-right">Sisa Fisik Akhir</th>
              <th className="px-3 py-2.5 text-center">Serah Terima Shift</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={11} className="text-center py-8 text-coffee-600 text-xs">
                  Tidak ada data bahan baku untuk tanggal ini.
                </td>
              </tr>
            ) : (
              items.map((row, index) => (
                <DailyItemTableRow key={row.itemId} row={row} index={index} />
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
