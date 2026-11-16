import type { ChangeEvent } from 'react'
import type { ShiftReportStatus, ShiftRow } from '../../lib/shift/calc'

interface ShiftSelectorProps {
  selectedDate: string
  onChangeDate: (date: string) => void
  shifts: ShiftRow[]
  selectedShiftId: string
  onSelectShiftId: (shiftId: string) => void
  status: ShiftReportStatus | null
  hasReport: boolean
}

function renderStatusBadge(hasReport: boolean, status: ShiftReportStatus | null) {
  if (!hasReport) {
    return <span className="px-2.5 py-1 text-xs rounded-md bg-stone-100 text-stone-700 font-medium">Belum Dibuat</span>
  }
  if (status === 'SUBMITTED') {
    return <span className="px-2.5 py-1 text-xs rounded-md bg-emerald-100 text-emerald-800 font-medium">Tersubmit</span>
  }
  if (status === 'LOCKED') {
    return <span className="px-2.5 py-1 text-xs rounded-md bg-stone-200 text-stone-800 font-medium">Terkunci</span>
  }
  return <span className="px-2.5 py-1 text-xs rounded-md bg-amber-100 text-amber-800 font-medium">Draft</span>
}

export function ShiftSelector({
  selectedDate,
  onChangeDate,
  shifts,
  selectedShiftId,
  onSelectShiftId,
  status,
  hasReport,
}: ShiftSelectorProps) {
  const handleDateChange = (e: ChangeEvent<HTMLInputElement>) => onChangeDate(e.target.value)
  const handleShiftChange = (e: ChangeEvent<HTMLSelectElement>) => onSelectShiftId(e.target.value)

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end bg-cream-50 p-4 rounded-xl border border-cream-200">
      <div>
        <label htmlFor="shift-date" className="block text-xs font-semibold text-coffee-800 mb-1.5">
          Tanggal Operasional
        </label>
        <input
          id="shift-date"
          type="date"
          value={selectedDate}
          onChange={handleDateChange}
          className="w-full text-sm px-3 py-2 bg-white rounded-lg border border-cream-300 text-coffee-950 focus:outline-none focus:ring-1 focus:ring-coffee-700"
        />
      </div>

      <div>
        <label htmlFor="shift-choice" className="block text-xs font-semibold text-coffee-800 mb-1.5">
          Pilih Shift
        </label>
        <select
          id="shift-choice"
          value={selectedShiftId}
          onChange={handleShiftChange}
          className="w-full text-sm px-3 py-2 bg-white rounded-lg border border-cream-300 text-coffee-950 focus:outline-none focus:ring-1 focus:ring-coffee-700"
        >
          {shifts.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.start_time.slice(0, 5)} - {s.end_time.slice(0, 5)})
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between md:justify-end gap-3 pb-1">
        <span className="text-xs text-coffee-700 font-medium">Status Laporan:</span>
        {renderStatusBadge(hasReport, status)}
      </div>
    </div>
  )
}
