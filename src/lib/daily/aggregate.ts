export type ShiftCode = 'SHIFT_1' | 'SHIFT_2';
export type ShiftStatus = 'NOT_CREATED' | 'DRAFT' | 'SUBMITTED' | 'LOCKED';

export interface ShiftSummary {
  shiftCode: ShiftCode;
  shiftName: string;
  status: ShiftStatus;
  inchargeName: string | null;
  notes: string | null;
  submittedAt: string | null;
}

export interface ItemMeta {
  id: string;
  code: string;
  name: string;
  unitSymbol: string;
}

export interface ShiftLineInput {
  shiftCode: ShiftCode;
  itemId: string;
  itemCode: string;
  itemName: string;
  unitSymbol: string;
  openingQty: number;
  incoming1Qty: number;
  incoming2Qty: number;
  soldQty: number;
  calibrationQty: number;
  wasteQty: number;
  wasteReason: string | null;
  closingQty: number;
}

export interface DailyItemRow {
  itemId: string;
  itemCode: string;
  itemName: string;
  unitSymbol: string;
  openingQty: number;
  incoming1Qty: number;
  incoming2Qty: number;
  soldQty: number;
  calibrationQty: number;
  wasteQty: number;
  wasteReasons: string[];
  closingQty: number;
  hasMismatch: boolean;
  mismatchMessage: string | null;
  shift1ClosingQty?: number;
  shift2OpeningQty?: number;
}

export interface AggregateParams {
  date: string;
  shifts: Record<ShiftCode, ShiftSummary>;
  items: ItemMeta[];
  lines: ShiftLineInput[];
}

export interface DailyReportAggregate {
  date: string;
  shifts: Record<ShiftCode, ShiftSummary>;
  items: DailyItemRow[];
  includedShiftCodes: ShiftCode[];
  draftShiftCodes: ShiftCode[];
}

export function getTodayDateString(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function roundTo3Decimals(value: number): number {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

export function isShiftIncluded(status: ShiftStatus): boolean {
  return status === 'SUBMITTED' || status === 'LOCKED';
}

function checkMismatch(
  s1: ShiftLineInput | undefined,
  s2: ShiftLineInput | undefined,
): { hasMismatch: boolean; mismatchMessage: string | null; s1Closing?: number; s2Opening?: number } {
  if (!s1 || !s2) return { hasMismatch: false, mismatchMessage: null };

  const s1Closing = roundTo3Decimals(s1.closingQty);
  const s2Opening = roundTo3Decimals(s2.openingQty);
  if (s1Closing !== s2Opening) {
    return {
      hasMismatch: true,
      mismatchMessage: 'Closing Shift 1 tidak sama dengan Opening Shift 2',
      s1Closing,
      s2Opening,
    };
  }

  return { hasMismatch: false, mismatchMessage: null, s1Closing, s2Opening };
}

const SHIFT_LABELS: Record<ShiftCode, string> = { SHIFT_1: 'Shift 1', SHIFT_2: 'Shift 2' };

function formatWasteReason(
  shiftCode: ShiftCode,
  line: ShiftLineInput | undefined,
  included: boolean,
): string | null {
  if (!included || !line || line.wasteQty <= 0) return null;
  const reason = line.wasteReason?.trim() ?? '';
  if (reason === '') return null;
  return `${SHIFT_LABELS[shiftCode]}: ${reason}`;
}

function computeItemRow(
  item: ItemMeta,
  s1: ShiftLineInput | undefined,
  s2: ShiftLineInput | undefined,
  s1Included: boolean,
  s2Included: boolean,
): DailyItemRow {
  const mismatch = checkMismatch(s1, s2);
  const openingQty = s1Included && s1 ? roundTo3Decimals(s1.openingQty) : s2Included && s2 ? roundTo3Decimals(s2.openingQty) : 0;
  const closingQty = s2Included && s2 ? roundTo3Decimals(s2.closingQty) : s1Included && s1 ? roundTo3Decimals(s1.closingQty) : 0;

  const s1In1 = s1Included ? (s1?.incoming1Qty ?? 0) : 0;
  const s2In1 = s2Included ? (s2?.incoming1Qty ?? 0) : 0;
  const s1In2 = s1Included ? (s1?.incoming2Qty ?? 0) : 0;
  const s2In2 = s2Included ? (s2?.incoming2Qty ?? 0) : 0;
  const s1Sold = s1Included ? (s1?.soldQty ?? 0) : 0;
  const s2Sold = s2Included ? (s2?.soldQty ?? 0) : 0;
  const s1Cal = s1Included ? (s1?.calibrationQty ?? 0) : 0;
  const s2Cal = s2Included ? (s2?.calibrationQty ?? 0) : 0;
  const s1Wst = s1Included ? (s1?.wasteQty ?? 0) : 0;
  const s2Wst = s2Included ? (s2?.wasteQty ?? 0) : 0;

  return {
    itemId: item.id,
    itemCode: item.code,
    itemName: item.name,
    unitSymbol: item.unitSymbol,
    openingQty,
    incoming1Qty: roundTo3Decimals(s1In1 + s2In1),
    incoming2Qty: roundTo3Decimals(s1In2 + s2In2),
    soldQty: roundTo3Decimals(s1Sold + s2Sold),
    calibrationQty: roundTo3Decimals(s1Cal + s2Cal),
    wasteQty: roundTo3Decimals(s1Wst + s2Wst),
    wasteReasons: [
      formatWasteReason('SHIFT_1', s1, s1Included),
      formatWasteReason('SHIFT_2', s2, s2Included),
    ].filter((reason): reason is string => reason !== null),
    closingQty,
    hasMismatch: mismatch.hasMismatch,
    mismatchMessage: mismatch.mismatchMessage,
    shift1ClosingQty: mismatch.s1Closing,
    shift2OpeningQty: mismatch.s2Opening,
  };
}

function indexLines(lines: ShiftLineInput[]): Map<string, ShiftLineInput> {
  const map = new Map<string, ShiftLineInput>();
  for (const line of lines) {
    map.set(`${line.shiftCode}:${line.itemId}`, line);
  }
  return map;
}

export function aggregateDailyReport(params: AggregateParams): DailyReportAggregate {
  const { date, shifts, items, lines } = params;
  const s1Status = shifts.SHIFT_1?.status ?? 'NOT_CREATED';
  const s2Status = shifts.SHIFT_2?.status ?? 'NOT_CREATED';
  const s1Included = isShiftIncluded(s1Status);
  const s2Included = isShiftIncluded(s2Status);

  const includedShiftCodes: ShiftCode[] = [];
  const draftShiftCodes: ShiftCode[] = [];
  if (s1Included) includedShiftCodes.push('SHIFT_1');
  if (s2Included) includedShiftCodes.push('SHIFT_2');
  if (s1Status === 'DRAFT') draftShiftCodes.push('SHIFT_1');
  if (s2Status === 'DRAFT') draftShiftCodes.push('SHIFT_2');

  const lineMap = indexLines(lines);
  const itemRows: DailyItemRow[] = items.map((item) => {
    const s1 = lineMap.get(`SHIFT_1:${item.id}`);
    const s2 = lineMap.get(`SHIFT_2:${item.id}`);
    return computeItemRow(item, s1, s2, s1Included, s2Included);
  });

  return { date, shifts, items: itemRows, includedShiftCodes, draftShiftCodes };
}
