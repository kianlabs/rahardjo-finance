import { useState, useMemo } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Coffee,
  Grid,
  Layers,
  LayoutList,
  Lock,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { ShiftTableRow } from './ShiftTableRow'
import type { ShiftLineInput } from '../../lib/shift/calc'

interface ShiftTableProps {
  lines: ShiftLineInput[]
  isReadOnly: boolean
  errorsByItem: Record<string, string>
  onChangeLine: (itemId: string, field: keyof ShiftLineInput, value: number | string) => void
}

const TABLE_HEADERS = [
  { label: 'Item & Satuan', align: 'text-left', sub: 'Nama bahan baku' },
  { label: 'Sisa Shift Lalu', align: 'text-right', sub: 'Stok awal (Otomatis)' },
  { label: 'Tambahan Gudang 1', align: 'text-right', sub: 'Transfer gudang #1' },
  { label: 'Tambahan Gudang 2', align: 'text-right', sub: 'Transfer gudang #2' },
  { label: 'Pemakaian Terjual', align: 'text-right', sub: 'Bahan menu terjual' },
  { label: 'Kalibrasi Mesin', align: 'text-right', sub: 'Dial-in grinder' },
  { label: 'Tumpah / Basi', align: 'text-right', sub: 'Waste di bar' },
  { label: 'Alasan Tumpah / Rusak', align: 'text-left', sub: 'Keterangan waste' },
  { label: 'Sisa Fisik di Bar', align: 'text-right', sub: 'Stok akhir hitungan' },
]

const QUICK_WASTE_REASONS = [
  'Tumpah saat racik',
  'Susu basi / kedaluwarsa',
  'Kalibrasi rasa gagal',
  'Salah buat pesanan',
  'Kemasan bocor / rusak',
]

function getItemCategoryHint(name: string): string {
  const lower = (name || '').toLowerCase()
  if (lower.includes('bean') || lower.includes('kopi') || lower.includes('espresso') || lower.includes('arabica')) {
    return 'Biji kopi yang dipakai di bar & kalibrasi mesin'
  }
  if (lower.includes('milk') || lower.includes('susu') || lower.includes('oat') || lower.includes('dairy')) {
    return 'Susu segar & dairy untuk racikan minuman'
  }
  if (lower.includes('syrup') || lower.includes('sirup') || lower.includes('sauce') || lower.includes('sugar') || lower.includes('gula')) {
    return 'Sirup & perasa manis racikan bar'
  }
  if (lower.includes('cup') || lower.includes('lid') || lower.includes('straw') || lower.includes('sedotan')) {
    return 'Cup & kemasan take-away'
  }
  return 'Bahan baku operasional bar'
}

/* -------------------------------------------------------------------------
   CARD VIEW COMPONENT FOR TABLET & MOBILE
   ------------------------------------------------------------------------- */
interface ShiftItemCardProps {
  line: ShiftLineInput
  isReadOnly: boolean
  error?: string
  onChange: (itemId: string, field: keyof ShiftLineInput, value: number | string) => void
}

function ShiftItemCard({ line, isReadOnly, error, onChange }: ShiftItemCardProps) {
  const isNegative = line.closing_qty < 0
  const isWasteMissing = line.waste_qty > 0 && !(line.waste_reason || '').trim()
  const categoryHint = getItemCategoryHint(line.item_name || '')

  const handleNumChange = (field: keyof ShiftLineInput) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    if (raw === '') {
      onChange(line.item_id, field, 0)
      return
    }
    const val = parseFloat(raw)
    onChange(line.item_id, field, Number.isNaN(val) ? 0 : val)
  }

  const handleReasonChange = (val: string) => {
    onChange(line.item_id, 'waste_reason', val)
  }

  return (
    <div
      className={`rounded-2xl border transition-all p-4 sm:p-5 space-y-4 shadow-xs ${
        error
          ? 'border-red-300 bg-red-50/40'
          : isNegative
          ? 'border-red-300 bg-white'
          : 'border-cream-200 bg-white hover:border-coffee-300'
      }`}
    >
      {/* Card Header: Item info & Sisa Fisik Badge */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-cream-200">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-base font-bold text-coffee-950">
              {line.item_name || line.item_code}
            </h4>
            <span className="text-[11px] font-mono font-medium text-coffee-600 bg-cream-100 px-2 py-0.5 rounded">
              {line.item_code}
            </span>
            <span className="text-xs font-bold text-coffee-900 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-200">
              {line.unit_symbol || '-'}
            </span>
          </div>
          <p className="text-[11px] text-coffee-600 mt-1 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-coffee-400" />
            {categoryHint}
          </p>
        </div>

        {/* Big Sisa Fisik Pill */}
        <div className="shrink-0 self-start sm:self-auto">
          <div className="text-[10px] font-semibold text-coffee-600 uppercase tracking-wider mb-0.5 text-right sm:block hidden">
            Sisa Fisik di Bar
          </div>
          <div
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-black shadow-xs ${
              isNegative
                ? 'bg-red-600 text-white animate-pulse'
                : 'bg-emerald-100 text-emerald-950 border border-emerald-300'
            }`}
          >
            {isNegative ? (
              <>
                <AlertTriangle className="w-4 h-4" />
                <span>Sisa Minus: {line.closing_qty} {line.unit_symbol}</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                <span>Sisa Fisik: {line.closing_qty} {line.unit_symbol}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-red-100 border border-red-200 text-red-900 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Grid: 2 Groups of Inputs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* GROUP 1: Stok Awal & Tambahan Gudang */}
        <div className="bg-cream-50/70 p-3.5 sm:p-4 rounded-xl border border-cream-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-coffee-900 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-coffee-700" />
              Stok Masuk &amp; Sisa Lalu
            </span>
            <span className="text-[10px] text-coffee-600 font-medium">Bahan Tersedia</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {/* Sisa Shift Lalu (Readonly) */}
            <div>
              <label className="block text-[11px] font-semibold text-coffee-800 mb-1 flex items-center gap-1">
                <Lock className="w-2.5 h-2.5 text-coffee-500" />
                Sisa Lalu
              </label>
              <div className="w-full text-right text-base sm:text-xs font-bold px-2.5 py-2.5 min-h-[44px] flex items-center justify-end bg-cream-100 rounded-xl border border-cream-300 text-coffee-700">
                {line.opening_qty}
              </div>
            </div>

            {/* Tambahan Gudang 1 */}
            <div>
              <label className="block text-[11px] font-semibold text-coffee-800 mb-1">
                Gudang 1
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                disabled={isReadOnly}
                value={line.incoming_1_qty === 0 ? '' : line.incoming_1_qty}
                placeholder="0"
                onChange={handleNumChange('incoming_1_qty')}
                className="w-full text-right text-base sm:text-xs font-bold px-2.5 py-2.5 min-h-[44px] bg-white rounded-xl border border-cream-300 text-coffee-950 focus:outline-none focus:ring-2 focus:ring-coffee-700 disabled:bg-cream-100 disabled:text-coffee-500"
              />
            </div>

            {/* Tambahan Gudang 2 */}
            <div>
              <label className="block text-[11px] font-semibold text-coffee-800 mb-1">
                Gudang 2
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                disabled={isReadOnly}
                value={line.incoming_2_qty === 0 ? '' : line.incoming_2_qty}
                placeholder="0"
                onChange={handleNumChange('incoming_2_qty')}
                className="w-full text-right text-base sm:text-xs font-bold px-2.5 py-2.5 min-h-[44px] bg-white rounded-xl border border-cream-300 text-coffee-950 focus:outline-none focus:ring-2 focus:ring-coffee-700 disabled:bg-cream-100 disabled:text-coffee-500"
              />
            </div>
          </div>
        </div>

        {/* GROUP 2: Pemakaian, Kalibrasi & Waste */}
        <div className="bg-cream-50/70 p-3.5 sm:p-4 rounded-xl border border-cream-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-coffee-900 flex items-center gap-1.5">
              <Coffee className="w-3.5 h-3.5 text-coffee-700" />
              Pemakaian &amp; Kalibrasi Bar
            </span>
            <span className="text-[10px] text-coffee-600 font-medium">Bahan Terpakai</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {/* Pemakaian Terjual */}
            <div>
              <label className="block text-[11px] font-semibold text-coffee-800 mb-1">
                Terjual
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                disabled={isReadOnly}
                value={line.sold_qty === 0 ? '' : line.sold_qty}
                placeholder="0"
                onChange={handleNumChange('sold_qty')}
                className="w-full text-right text-base sm:text-xs font-bold px-2.5 py-2.5 min-h-[44px] bg-white rounded-xl border border-cream-300 text-coffee-950 focus:outline-none focus:ring-2 focus:ring-coffee-700 disabled:bg-cream-100 disabled:text-coffee-500"
              />
            </div>

            {/* Kalibrasi Mesin Kopi */}
            <div>
              <label className="block text-[11px] font-semibold text-coffee-800 mb-1 flex items-center gap-1">
                <Coffee className="w-3 h-3 text-amber-700" />
                Kalibrasi
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                disabled={isReadOnly}
                value={line.calibration_qty === 0 ? '' : line.calibration_qty}
                placeholder="0"
                onChange={handleNumChange('calibration_qty')}
                className="w-full text-right text-base sm:text-xs font-bold px-2.5 py-2.5 min-h-[44px] bg-white rounded-xl border border-cream-300 text-coffee-950 focus:outline-none focus:ring-2 focus:ring-coffee-700 disabled:bg-cream-100 disabled:text-coffee-500"
              />
            </div>

            {/* Tumpah / Basi */}
            <div>
              <label className="block text-[11px] font-semibold text-coffee-800 mb-1 flex items-center gap-1">
                <Trash2 className="w-3 h-3 text-red-600" />
                Tumpah
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                disabled={isReadOnly}
                value={line.waste_qty === 0 ? '' : line.waste_qty}
                placeholder="0"
                onChange={handleNumChange('waste_qty')}
                className={`w-full text-right text-base sm:text-xs font-bold px-2.5 py-2.5 min-h-[44px] rounded-xl border transition-all ${
                  line.waste_qty > 0
                    ? 'border-red-400 bg-red-50/50 text-red-950'
                    : 'border-cream-300 bg-white text-coffee-950'
                } focus:outline-none focus:ring-2 focus:ring-coffee-700 disabled:bg-cream-100 disabled:text-coffee-500`}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Explicit Negative Closing Warning (Text + Icon) */}
      {isNegative && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-red-100 border border-red-300 text-red-950 text-xs font-semibold">
          <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
          <span>
            Stok akhir minus ({line.closing_qty} {line.unit_symbol})! Jumlah terpakai, kalibrasi, atau waste melebihi stok yang tersedia.
          </span>
        </div>
      )}

      {/* Alasan Waste (shown prominently when waste > 0) */}
      {line.waste_qty > 0 && (
        <div className="bg-red-50/60 p-3.5 sm:p-4 rounded-xl border border-red-200 space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-red-950 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
              Alasan Bahan Terbuang / Tumpah ({line.waste_qty} {line.unit_symbol})
            </label>
            <span className="text-[10px] text-red-700 font-semibold">Wajib Diisi</span>
          </div>

          {/* Select Dropdown for quick selection */}
          <select
            disabled={isReadOnly}
            value={QUICK_WASTE_REASONS.includes(line.waste_reason || '') ? (line.waste_reason || '') : (line.waste_reason ? 'Lainnya' : '')}
            onChange={(e) => {
              const val = e.target.value
              if (val === 'Lainnya') {
                if (QUICK_WASTE_REASONS.includes(line.waste_reason || '')) {
                  handleReasonChange('')
                }
              } else {
                handleReasonChange(val)
              }
            }}
            className="w-full text-xs sm:text-sm font-medium px-3 min-h-[44px] bg-white rounded-xl border border-red-200 text-coffee-950 focus:outline-none focus:ring-2 focus:ring-red-500"
          >
            <option value="">-- Pilih Alasan Rusak / Kedaluwarsa --</option>
            <option value="Susu basi / kedaluwarsa">Susu basi / kedaluwarsa</option>
            <option value="Tumpah saat racik">Tumpah saat racik</option>
            <option value="Salah buat pesanan">Salah buat pesanan</option>
            <option value="Kalibrasi rasa gagal">Kalibrasi rasa gagal</option>
            <option value="Kemasan bocor / rusak">Kemasan bocor / rusak</option>
            <option value="Lainnya">Lainnya (Tulis alasan sendiri di bawah)</option>
          </select>

          {/* Text Input for details or custom reason */}
          <input
            type="text"
            disabled={isReadOnly}
            value={line.waste_reason || ''}
            placeholder="Atau ketik keterangan alasan terbuang..."
            maxLength={200}
            onChange={(e) => handleReasonChange(e.target.value)}
            className={`w-full text-xs sm:text-sm font-medium px-3 min-h-[44px] bg-white rounded-xl border ${
              isWasteMissing ? 'border-red-500 ring-1 ring-red-400' : 'border-red-200'
            } text-coffee-950 placeholder:text-coffee-400 focus:outline-none focus:ring-2 focus:ring-red-500`}
          />
        </div>
      )}

      {/* Calculation Formula Strip */}
      <div className="text-[11px] text-coffee-700 bg-cream-50 px-3 py-2 rounded-xl flex items-center justify-between flex-wrap gap-2 border border-cream-200">
        <span className="font-medium text-coffee-600">Rumus Sisa Fisik:</span>
        <span className="font-mono text-coffee-900">
          {line.opening_qty} (Awal) + {line.incoming_1_qty + line.incoming_2_qty} (Masuk) -{' '}
          {line.sold_qty} (Terjual) - {line.calibration_qty} (Kalibrasi) - {line.waste_qty} (Tumpah) ={' '}
          <strong className={isNegative ? 'text-red-700 font-bold' : 'text-emerald-800 font-bold'}>
            {line.closing_qty} {line.unit_symbol}
          </strong>
        </span>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------
   MAIN SHIFT TABLE / CARD CONTAINER
   ------------------------------------------------------------------------- */
export function ShiftTable({ lines, isReadOnly, errorsByItem, onChangeLine }: ShiftTableProps) {
  const [viewMode, setViewMode] = useState<'card' | 'table'>('card')
  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState<'all' | 'waste' | 'negative'>('all')

  const filteredLines = useMemo(() => {
    return lines.filter((l) => {
      const matchSearch =
        searchQuery.trim() === '' ||
        (l.item_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (l.item_code || '').toLowerCase().includes(searchQuery.toLowerCase())

      if (!matchSearch) return false

      if (filterType === 'waste') {
        return l.waste_qty > 0 || l.calibration_qty > 0
      }
      if (filterType === 'negative') {
        return l.closing_qty < 0
      }
      return true
    })
  }, [lines, searchQuery, filterType])

  const wasteCount = useMemo(() => lines.filter((l) => l.waste_qty > 0 || l.calibration_qty > 0).length, [lines])
  const negativeCount = useMemo(() => lines.filter((l) => l.closing_qty < 0).length, [lines])

  if (lines.length === 0) {
    return (
      <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-cream-300 bg-cream-50/60 space-y-2">
        <Coffee className="w-8 h-8 text-coffee-400 mx-auto" />
        <p className="text-sm font-semibold text-coffee-900">Belum ada bahan baku untuk shift ini</p>
        <p className="text-xs text-coffee-600 max-w-md mx-auto">
          Pastikan master data bahan baku sudah aktif atau klik buat draf untuk memuat stok awal meja bar.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Section Header: Step 2 & 3 Explanation */}
      <div className="bg-gradient-to-br from-cream-50 via-white to-cream-100/60 p-4 rounded-2xl border border-cream-200 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-cream-200">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-coffee-800 text-cream-50 text-xs font-bold shadow-xs">
              2 &amp; 3
            </span>
            <div>
              <h3 className="text-sm font-bold text-coffee-950">
                Cek Stok Masuk, Pemakaian, Kalibrasi &amp; Sisa Fisik di Bar
              </h3>
              <p className="text-[11px] text-coffee-600">
                Periksa bahan dari gudang, pemakaian menu, kalibrasi grinder, dan hitung sisa fisik di meja bar.
              </p>
            </div>
          </div>

          {/* View Mode Switcher (Card vs Table) */}
          <div className="flex items-center gap-1 bg-cream-100 p-1 rounded-xl self-start sm:self-auto border border-cream-200">
            <button
              type="button"
              onClick={() => setViewMode('card')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                viewMode === 'card'
                  ? 'bg-coffee-900 text-white shadow-xs'
                  : 'text-coffee-800 hover:text-coffee-950'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              Mode Kartu (Tablet)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-coffee-900 text-white shadow-xs'
                  : 'text-coffee-800 hover:text-coffee-950'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              Mode Tabel
            </button>
          </div>
        </div>

        {/* Search & Quick Filter Chips */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          {/* Search Bar */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-coffee-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari bahan baku (kopi, susu, sirup, cup)..."
              className="w-full text-xs font-medium pl-9 pr-4 py-2 bg-white rounded-xl border border-cream-300 text-coffee-950 placeholder:text-coffee-400 focus:outline-none focus:ring-2 focus:ring-coffee-700 shadow-2xs"
            />
          </div>

          {/* Quick Filter Buttons */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setFilterType('all')}
              className={`text-xs px-2.5 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                filterType === 'all'
                  ? 'bg-coffee-800 text-white'
                  : 'bg-cream-100 text-coffee-800 hover:bg-cream-200'
              }`}
            >
              Semua ({lines.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('waste')}
              className={`text-xs px-2.5 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                filterType === 'waste'
                  ? 'bg-amber-700 text-white'
                  : 'bg-cream-100 text-coffee-800 hover:bg-cream-200'
              }`}
            >
              <Coffee className="w-3 h-3" />
              Kalibrasi &amp; Waste ({wasteCount})
            </button>
            {negativeCount > 0 && (
              <button
                type="button"
                onClick={() => setFilterType('negative')}
                className={`text-xs px-2.5 py-1.5 rounded-lg font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                  filterType === 'negative'
                    ? 'bg-red-600 text-white'
                    : 'bg-red-100 text-red-800 hover:bg-red-200'
                }`}
              >
                <AlertTriangle className="w-3 h-3" />
                Stok Minus ({negativeCount})
              </button>
            )}
          </div>
        </div>
      </div>

      {/* RENDER MODE: CARD VIEW (Tablet & Mobile Friendly) */}
      {viewMode === 'card' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredLines.map((line) => (
            <ShiftItemCard
              key={line.item_id}
              line={line}
              isReadOnly={isReadOnly}
              error={errorsByItem[line.item_id]}
              onChange={onChangeLine}
            />
          ))}
          {filteredLines.length === 0 && (
            <div className="col-span-full py-8 text-center text-xs text-coffee-600 bg-cream-50 rounded-xl border border-cream-200">
              Tidak ada bahan baku yang cocok dengan pencarian &quot;{searchQuery}&quot;.
            </div>
          )}
        </div>
      )}

      {/* RENDER MODE: TABLE VIEW (Desktop / Compact View with Sticky Header & Sticky Item Column) */}
      {viewMode === 'table' && (
        <div className="overflow-x-auto rounded-2xl border border-cream-200 bg-white shadow-xs">
          <table className="w-full text-left border-collapse min-w-[980px]">
            <thead>
              <tr className="border-b border-cream-200 bg-cream-100 text-coffee-900 text-xs font-bold">
                {TABLE_HEADERS.map((h, i) => (
                  <th
                    key={h.label}
                    className={`py-3 px-3.5 ${h.align} ${
                      i === 0
                        ? 'sticky left-0 z-20 bg-cream-100 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)]'
                        : ''
                    }`}
                  >
                    <div>{h.label}</div>
                    <div className="text-[10px] text-coffee-600 font-normal mt-0.5">{h.sub}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {filteredLines.map((line) => (
                <ShiftTableRow
                  key={line.item_id}
                  line={line}
                  isReadOnly={isReadOnly}
                  error={errorsByItem[line.item_id]}
                  onChange={onChangeLine}
                />
              ))}
              {filteredLines.length === 0 && (
                <tr>
                  <td colSpan={TABLE_HEADERS.length} className="py-8 text-center text-xs text-coffee-600">
                    Tidak ada bahan baku yang cocok dengan pencarian &quot;{searchQuery}&quot;.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
