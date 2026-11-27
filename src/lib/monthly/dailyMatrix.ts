import { roundQty } from './status'
import type {
  ItemBaseInfo,
  MonthlyDailyMatrix,
  MonthlyDailyMatrixRow,
  ShiftReportLineInfo,
} from './types'

const YEAR_MONTH_RE = /^(\d{4})-(\d{2})$/
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

export function getDaysInYearMonth(yearMonth: string): number {
  const match = YEAR_MONTH_RE.exec(yearMonth)
  if (!match) {
    throw new Error(`Format bulan tidak valid: ${yearMonth}`)
  }
  const year = Number.parseInt(match[1], 10)
  const month = Number.parseInt(match[2], 10)
  if (month < 1 || month > 12) {
    throw new Error(`Format bulan tidak valid: ${yearMonth}`)
  }
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

function extractDayIndex(reportDate: string | undefined, yearMonth: string, daysInMonth: number): number | null {
  if (!reportDate) return null
  const match = ISO_DATE_RE.exec(reportDate)
  if (!match) return null
  if (`${match[1]}-${match[2]}` !== yearMonth) return null
  const day = Number.parseInt(match[3], 10)
  if (day < 1 || day > daysInMonth) return null
  return day - 1
}

/**
 * Membangun tabel Rekap bulanan per item x tanggal 1..akhir bulan.
 * - Setiap sel tanggal menarik total Sold hari itu (Shift 1 + Shift 2 SUBMITTED/LOCKED).
 * - Kolom TOTAL menjumlahkan SEMUA hari 1..akhir bulan (termasuk hari 1 dan 2).
 * - Total pemakaian = Sold + Kalibrasi + Rusak/Kedaluwarsa (untuk Fase 5 HPP).
 */
export function aggregateMonthlyDailyMatrix(
  items: ItemBaseInfo[],
  lines: ShiftReportLineInfo[],
  yearMonth: string,
): MonthlyDailyMatrix {
  const daysInMonth = getDaysInYearMonth(yearMonth)

  interface Acc {
    dailySold: number[]
    extraSoldWithoutDate: number
    calibrationQty: number
    wasteQty: number
  }

  const accByItem = new Map<string, Acc>()

  for (const line of lines) {
    let acc = accByItem.get(line.itemId)
    if (!acc) {
      acc = {
        dailySold: new Array<number>(daysInMonth).fill(0),
        extraSoldWithoutDate: 0,
        calibrationQty: 0,
        wasteQty: 0,
      }
      accByItem.set(line.itemId, acc)
    }

    const sold = Number.isFinite(line.soldQty) ? line.soldQty : 0
    const cal = Number.isFinite(line.calibrationQty) ? line.calibrationQty : 0
    const waste = Number.isFinite(line.wasteQty) ? line.wasteQty : 0

    const dayIndex = extractDayIndex(line.reportDate, yearMonth, daysInMonth)
    if (dayIndex !== null) {
      acc.dailySold[dayIndex] = roundQty(acc.dailySold[dayIndex] + sold)
    } else if (!line.reportDate) {
      acc.extraSoldWithoutDate = roundQty(acc.extraSoldWithoutDate + sold)
    }

    acc.calibrationQty = roundQty(acc.calibrationQty + cal)
    acc.wasteQty = roundQty(acc.wasteQty + waste)
  }

  const rows: MonthlyDailyMatrixRow[] = items.map((item) => {
    const acc = accByItem.get(item.id)
    const dailySold = acc ? acc.dailySold : new Array<number>(daysInMonth).fill(0)
    const sumDays = dailySold.reduce((sum, val) => roundQty(sum + val), 0)
    const totalSold = roundQty(sumDays + (acc?.extraSoldWithoutDate ?? 0))
    const calibrationQty = acc ? roundQty(acc.calibrationQty) : 0
    const wasteQty = acc ? roundQty(acc.wasteQty) : 0
    const totalConsumption = roundQty(totalSold + calibrationQty + wasteQty)

    return {
      itemId: item.id,
      itemCode: item.code,
      itemName: item.name,
      categoryName: item.categoryName,
      unitSymbol: item.unitSymbol,
      dailySold,
      totalSold,
      calibrationQty,
      wasteQty,
      totalConsumption,
    }
  })

  return { yearMonth, daysInMonth, rows }
}

/**
 * Mengagregasi total Sold bulanan per item dari baris laporan shift SUBMITTED/LOCKED
 * (mencakup seluruh hari 1..akhir bulan) untuk mengisi Barang Keluar Gudang.
 */
export function buildMonthlySoldByItemMap(lines: ShiftReportLineInfo[]): Map<string, number> {
  const soldByItem = new Map<string, number>()
  for (const line of lines) {
    const sold = Number.isFinite(line.soldQty) && line.soldQty > 0 ? line.soldQty : 0
    if (sold <= 0) continue
    soldByItem.set(line.itemId, roundQty((soldByItem.get(line.itemId) ?? 0) + sold))
  }
  return soldByItem
}
