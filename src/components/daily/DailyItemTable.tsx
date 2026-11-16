import { Card } from '../common/Card';
import { DailyItemTableRow } from './DailyItemTableRow';
import type { DailyItemRow } from '../../lib/daily/aggregate';

interface DailyItemTableProps {
  items: DailyItemRow[];
}

export function DailyItemTable({ items }: DailyItemTableProps) {
  return (
    <Card
      title="Rekapitulasi Stok Bahan Baku"
      subtitle="Kalkulasi stok dari shift final: Awal + Masuk 1 + Masuk 2 - Terjual - Kalibrasi - Rusak = Akhir"
    >
      <div className="overflow-x-auto -mx-5 md:-mx-6">
        <table className="w-full text-left border-collapse min-w-[760px]">
          <thead>
            <tr className="bg-cream-100 text-coffee-800 text-xs font-semibold border-y border-cream-200">
              <th className="px-3 py-2 text-center w-10">No</th>
              <th className="px-3 py-2">Bahan Baku</th>
              <th className="px-3 py-2 text-center">Satuan</th>
              <th className="px-3 py-2 text-right">Awal</th>
              <th className="px-3 py-2 text-right">Masuk 1</th>
              <th className="px-3 py-2 text-right">Masuk 2</th>
              <th className="px-3 py-2 text-right">Terjual</th>
              <th className="px-3 py-2 text-right">Kalibrasi</th>
              <th className="px-3 py-2 text-right">Rusak</th>
              <th className="px-3 py-2 text-right">Akhir</th>
              <th className="px-3 py-2 text-center">Validasi Shift</th>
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
