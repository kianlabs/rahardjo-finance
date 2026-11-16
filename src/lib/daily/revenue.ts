import { isShiftIncluded, type ShiftCode, type ShiftStatus, type ShiftSummary } from './aggregate';

export interface ShiftRevenueSummary {
  shiftCode: ShiftCode;
  shiftName: string;
  status: ShiftStatus;
  amount: number | null;
  isDraft: boolean;
}

export interface DailyRevenueSummary {
  shifts: ShiftRevenueSummary[];
  totalFinal: number;
}

const SHIFT_ORDER: ShiftCode[] = ['SHIFT_1', 'SHIFT_2'];
const SHIFT_FALLBACK_NAMES: Record<ShiftCode, string> = {
  SHIFT_1: 'Shift 1',
  SHIFT_2: 'Shift 2',
};

export function roundToCents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatRupiah(value: number): string {
  const formatted = value.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return `Rp ${formatted}`;
}

function resolveAmount(status: ShiftStatus, amount: number | undefined): number | null {
  if (status === 'NOT_CREATED') return null;
  return amount ?? null;
}

function buildShiftRevenue(
  shiftCode: ShiftCode,
  summary: ShiftSummary | undefined,
  amountsByShift: Partial<Record<ShiftCode, number>>,
): ShiftRevenueSummary {
  const status = summary?.status ?? 'NOT_CREATED';
  const amount = resolveAmount(status, amountsByShift[shiftCode]);
  return {
    shiftCode,
    shiftName: summary?.shiftName ?? SHIFT_FALLBACK_NAMES[shiftCode],
    status,
    amount,
    isDraft: status === 'DRAFT' && amount !== null,
  };
}

function sumFinalAmounts(shifts: ShiftRevenueSummary[]): number {
  const total = shifts
    .filter((shift) => isShiftIncluded(shift.status) && shift.amount !== null)
    .reduce((sum, shift) => sum + (shift.amount ?? 0), 0);
  return roundToCents(total);
}

export function aggregateRevenue(
  shifts: Record<ShiftCode, ShiftSummary>,
  amountsByShift: Partial<Record<ShiftCode, number>>,
): DailyRevenueSummary {
  const shiftRevenues = SHIFT_ORDER.map((shiftCode) =>
    buildShiftRevenue(shiftCode, shifts[shiftCode], amountsByShift),
  );
  return {
    shifts: shiftRevenues,
    totalFinal: sumFinalAmounts(shiftRevenues),
  };
}
