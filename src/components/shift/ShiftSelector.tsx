import { useMemo, type ChangeEvent } from 'react'
import {
  Calendar,
  CheckCircle2,
  Clock,
  FileEdit,
  Lock,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react'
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

function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return ''
  try {
    const [year, month, day] = dateStr.split('-').map(Number)
    const date = new Date(year, month - 1, day)
    return date.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  } catch {
    return dateStr
  }
}

function getRelativeDateStr(offsetDays: number): string {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function renderStatusBadge(hasReport: boolean, status: ShiftReportStatus | null) {
  if (!hasReport) {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-full bg-cream-100 text-coffee-800 font-semibold border border-cream-200">
        <Clock className="w-3.5 h-3.5 text-coffee-600" />
        Belum Dibuat
      </span>
    )
  }
  if (status === 'SUBMITTED') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-full bg-emerald-100 text-emerald-800 font-semibold border border-emerald-300">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
        Tersubmit Resmi
      </span>
    )
  }
  if (status === 'LOCKED') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-full bg-blue-100 text-blue-800 font-semibold border border-blue-300">
        <Lock className="w-3.5 h-3.5 text-blue-600" />
        Terkunci
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-full bg-amber-100 text-amber-800 font-semibold border border-amber-300">
      <FileEdit className="w-3.5 h-3.5 text-amber-600" />
      Draf Berjalan
    </span>
  )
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
  const todayStr = useMemo(() => getRelativeDateStr(0), [])
  const yesterdayStr = useMemo(() => getRelativeDateStr(-1), [])

  const handleDateChange = (e: ChangeEvent<HTMLInputElement>) => onChangeDate(e.target.value)

  return (
    <div className="bg-gradient-to-br from-cream-50 via-white to-cream-100/60 p-4 sm:p-5 rounded-2xl border border-cream-200 shadow-sm space-y-4">
      {/* Step Header & Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-cream-200">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-coffee-800 text-cream-50 text-xs font-bold shadow-xs">
            1
          </span>
          <div>
            <h3 className="text-sm font-bold text-coffee-950">Pilih Shift &amp; Tanggal Operasional</h3>
            <p className="text-[11px] text-coffee-600">Pilih tanggal dan giliran kerja barista di bar</p>
          </div>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="text-xs text-coffee-700 font-medium hidden sm:inline">Status:</span>
          {renderStatusBadge(hasReport, status)}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Date Selection */}
        <div className="lg:col-span-5 space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="shift-date" className="text-xs font-semibold text-coffee-900 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-coffee-700" />
              Tanggal Kalender
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onChangeDate(todayStr)}
                className={`text-[11px] px-2 py-0.5 rounded font-medium transition-colors ${
                  selectedDate === todayStr
                    ? 'bg-coffee-800 text-cream-50'
                    : 'bg-cream-100 text-coffee-700 hover:bg-cream-200'
                }`}
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={() => onChangeDate(yesterdayStr)}
                className={`text-[11px] px-2 py-0.5 rounded font-medium transition-colors ${
                  selectedDate === yesterdayStr
                    ? 'bg-coffee-800 text-cream-50'
                    : 'bg-cream-100 text-coffee-700 hover:bg-cream-200'
                }`}
              >
                Kemarin
              </button>
            </div>
          </div>

          <div className="relative">
            <input
              id="shift-date"
              type="date"
              value={selectedDate}
              onChange={handleDateChange}
              className="w-full text-sm font-medium px-3.5 py-2.5 bg-white rounded-xl border border-cream-300 text-coffee-950 focus:outline-none focus:ring-2 focus:ring-coffee-700 focus:border-coffee-700 shadow-xs"
            />
          </div>
          <p className="text-[11px] text-coffee-700 font-medium pl-1">
            {formatDisplayDate(selectedDate)}
          </p>
        </div>

        {/* Shift Selection Pills/Cards */}
        <div className="lg:col-span-7 space-y-2">
          <label className="text-xs font-semibold text-coffee-900 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-coffee-700" />
            Pilih Giliran Shift Barista
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {shifts.map((s) => {
              const isSelected = s.id === selectedShiftId
              const isMorning = s.code === 'SHIFT_1' || s.name.toLowerCase().includes('pagi') || s.name.toLowerCase().includes('1')
              const Icon = isMorning ? Sun : Moon

              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectShiftId(s.id)}
                  className={`text-left p-3 rounded-xl border transition-all relative cursor-pointer ${
                    isSelected
                      ? 'bg-coffee-900 text-cream-50 border-coffee-900 ring-2 ring-coffee-700 shadow-sm'
                      : 'bg-white text-coffee-900 border-cream-300 hover:border-coffee-400 hover:bg-cream-50/70 shadow-xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div
                        className={`p-1.5 rounded-lg ${
                          isSelected
                            ? isMorning
                              ? 'bg-amber-400 text-coffee-950'
                              : 'bg-indigo-400 text-coffee-950'
                            : isMorning
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-indigo-100 text-indigo-800'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold leading-tight">
                          {isMorning ? 'Shift Pagi (Shift 1)' : 'Shift Malam (Shift 2)'}
                        </div>
                        <div className={`text-[11px] font-mono mt-0.5 ${isSelected ? 'text-cream-200' : 'text-coffee-600'}`}>
                          {s.start_time.slice(0, 5)} – {s.end_time.slice(0, 5)} WIB
                        </div>
                      </div>
                    </div>
                    {isSelected && (
                      <span className="shrink-0 p-0.5 rounded-full bg-cream-50 text-coffee-950">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  <div className="mt-2 text-[10px] flex items-center gap-1">
                    <Sparkles className="w-3 h-3 opacity-70" />
                    <span className={isSelected ? 'text-cream-200' : 'text-coffee-600'}>
                      {isMorning ? 'Buka bar, cek stok masuk & kalibrasi' : 'Tutup bar, sisa stok & setoran kasir'}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
