import { describe, expect, it } from 'vitest';

import {
  aggregateDailyReport,
  getTodayDateString,
  isShiftIncluded,
  roundTo3Decimals,
  type ItemMeta,
  type ShiftLineInput,
  type ShiftSummary,
} from './aggregate';

describe('getTodayDateString', () => {
  it('menghasilkan format YYYY-MM-DD sesuai tanggal lokal', () => {
    const fixedDate = new Date(2026, 10, 16);
    expect(getTodayDateString(fixedDate)).toBe('2026-11-16');
  });
});

describe('roundTo3Decimals', () => {
  it('membulatkan desimal dengan presisi 3 desimal', () => {
    expect(roundTo3Decimals(0.1 + 0.2)).toBe(0.3);
    expect(roundTo3Decimals(1.2345)).toBe(1.235);
    expect(roundTo3Decimals(1.2344)).toBe(1.234);
  });
});

describe('isShiftIncluded', () => {
  it('hanya menyertakan shift SUBMITTED dan LOCKED', () => {
    expect(isShiftIncluded('SUBMITTED')).toBe(true);
    expect(isShiftIncluded('LOCKED')).toBe(true);
    expect(isShiftIncluded('DRAFT')).toBe(false);
    expect(isShiftIncluded('NOT_CREATED')).toBe(false);
  });
});

describe('aggregateDailyReport', () => {
  const item: ItemMeta = { id: 'item-1', code: 'BNS01', name: 'Beans', unitSymbol: 'gr' };

  const mkShift = (c: 'SHIFT_1' | 'SHIFT_2', st: ShiftSummary['status']): ShiftSummary => ({
    shiftCode: c,
    shiftName: c,
    status: st,
    inchargeName: 'Barista',
    notes: `Note ${c}`,
    submittedAt: st === 'SUBMITTED' ? '2026-11-16T15:00:00Z' : null,
  });

  const mkLine = (c: 'SHIFT_1' | 'SHIFT_2', p: Partial<ShiftLineInput> = {}): ShiftLineInput => ({
    shiftCode: c,
    itemId: 'item-1',
    itemCode: 'BNS01',
    itemName: 'Beans',
    unitSymbol: 'gr',
    openingQty: 1000,
    incoming1Qty: 0,
    incoming2Qty: 0,
    soldQty: 100,
    calibrationQty: 10,
    wasteQty: 5,
    closingQty: 885,
    ...p,
    wasteReason: p.wasteReason ?? null,
  });

  it('mengagregasi data saat kedua shift SUBMITTED', () => {
    const shifts = { SHIFT_1: mkShift('SHIFT_1', 'SUBMITTED'), SHIFT_2: mkShift('SHIFT_2', 'SUBMITTED') };
    const l1 = mkLine('SHIFT_1', { openingQty: 1000, incoming1Qty: 200, soldQty: 300, closingQty: 900 });
    const l2 = mkLine('SHIFT_2', { openingQty: 900, incoming2Qty: 100, soldQty: 200, closingQty: 800 });

    const res = aggregateDailyReport({ date: '2026-11-16', shifts, items: [item], lines: [l1, l2] });
    expect(res.includedShiftCodes).toEqual(['SHIFT_1', 'SHIFT_2']);
    expect(res.items[0]).toMatchObject({
      openingQty: 1000,
      incoming1Qty: 200,
      incoming2Qty: 100,
      soldQty: 500,
      closingQty: 800,
      hasMismatch: false,
    });
  });

  it('mengagregasi hanya Shift 1 jika Shift 2 belum dibuat', () => {
    const shifts = { SHIFT_1: mkShift('SHIFT_1', 'SUBMITTED'), SHIFT_2: mkShift('SHIFT_2', 'NOT_CREATED') };
    const l1 = mkLine('SHIFT_1', { openingQty: 500, incoming1Qty: 100, soldQty: 150, closingQty: 450 });

    const res = aggregateDailyReport({ date: '2026-11-16', shifts, items: [item], lines: [l1] });
    expect(res.includedShiftCodes).toEqual(['SHIFT_1']);
    expect(res.items[0]).toMatchObject({ openingQty: 500, incoming1Qty: 100, closingQty: 450 });
  });

  it('mengecualikan Shift 2 jika berstatus DRAFT', () => {
    const shifts = { SHIFT_1: mkShift('SHIFT_1', 'SUBMITTED'), SHIFT_2: mkShift('SHIFT_2', 'DRAFT') };
    const l1 = mkLine('SHIFT_1', { openingQty: 1000, soldQty: 200, closingQty: 800 });
    const l2 = mkLine('SHIFT_2', { openingQty: 800, soldQty: 300, closingQty: 500 });

    const res = aggregateDailyReport({ date: '2026-11-16', shifts, items: [item], lines: [l1, l2] });
    expect(res.includedShiftCodes).toEqual(['SHIFT_1']);
    expect(res.draftShiftCodes).toEqual(['SHIFT_2']);
    expect(res.items[0]).toMatchObject({ openingQty: 1000, soldQty: 200, closingQty: 800 });
  });

  it('mendeteksi mismatch saat closing Shift 1 != opening Shift 2', () => {
    const shifts = { SHIFT_1: mkShift('SHIFT_1', 'SUBMITTED'), SHIFT_2: mkShift('SHIFT_2', 'SUBMITTED') };
    const l1 = mkLine('SHIFT_1', { closingQty: 850 });
    const l2 = mkLine('SHIFT_2', { openingQty: 800 });

    const res = aggregateDailyReport({ date: '2026-11-16', shifts, items: [item], lines: [l1, l2] });
    expect(res.items[0].hasMismatch).toBe(true);
    expect(res.items[0].mismatchMessage).toBe('Closing Shift 1 tidak sama dengan Opening Shift 2');
    expect(res.items[0].shift1ClosingQty).toBe(850);
    expect(res.items[0].shift2OpeningQty).toBe(800);
  });

  it('mendeteksi mismatch meski Shift 2 masih DRAFT', () => {
    const shifts = { SHIFT_1: mkShift('SHIFT_1', 'SUBMITTED'), SHIFT_2: mkShift('SHIFT_2', 'DRAFT') };
    const l1 = mkLine('SHIFT_1', { closingQty: 500 });
    const l2 = mkLine('SHIFT_2', { openingQty: 480 });

    const res = aggregateDailyReport({ date: '2026-11-16', shifts, items: [item], lines: [l1, l2] });
    expect(res.items[0].hasMismatch).toBe(true);
  });

  it('membulatkan penjumlahan desimal hingga 3 desimal', () => {
    const shifts = { SHIFT_1: mkShift('SHIFT_1', 'SUBMITTED'), SHIFT_2: mkShift('SHIFT_2', 'LOCKED') };
    const l1 = mkLine('SHIFT_1', { soldQty: 0.1, calibrationQty: 0.004, wasteQty: 1.0005 });
    const l2 = mkLine('SHIFT_2', { soldQty: 0.2, calibrationQty: 0.005, wasteQty: 2.0004 });

    const res = aggregateDailyReport({ date: '2026-11-16', shifts, items: [item], lines: [l1, l2] });
    expect(res.items[0].soldQty).toBe(0.3);
    expect(res.items[0].calibrationQty).toBe(0.009);
    expect(res.items[0].wasteQty).toBe(3.001);
  });

  it('menggabungkan alasan rusak dari Shift 1 dan Shift 2 dengan prefiks shift', () => {
    const shifts = { SHIFT_1: mkShift('SHIFT_1', 'SUBMITTED'), SHIFT_2: mkShift('SHIFT_2', 'LOCKED') };
    const l1 = mkLine('SHIFT_1', { wasteQty: 2, wasteReason: 'Jatuh saat cuci' });
    const l2 = mkLine('SHIFT_2', { wasteQty: 1, wasteReason: 'Kadaluarsa' });
    const res = aggregateDailyReport({ date: '2026-11-16', shifts, items: [item], lines: [l1, l2] });
    expect(res.items[0].wasteReasons).toEqual(['Shift 1: Jatuh saat cuci', 'Shift 2: Kadaluarsa']);
  });

  it('mengabaikan alasan rusak dari shift DRAFT', () => {
    const shifts = { SHIFT_1: mkShift('SHIFT_1', 'SUBMITTED'), SHIFT_2: mkShift('SHIFT_2', 'DRAFT') };
    const l1 = mkLine('SHIFT_1', { wasteQty: 0, wasteReason: null });
    const l2 = mkLine('SHIFT_2', { wasteQty: 4, wasteReason: 'Tumpah' });
    const res = aggregateDailyReport({ date: '2026-11-16', shifts, items: [item], lines: [l1, l2] });
    expect(res.items[0].wasteReasons).toEqual([]);
  });

  it('mengabaikan alasan kosong, spasi saja, atau wasteQty nol', () => {
    const shifts = { SHIFT_1: mkShift('SHIFT_1', 'SUBMITTED'), SHIFT_2: mkShift('SHIFT_2', 'SUBMITTED') };
    const l1 = mkLine('SHIFT_1', { wasteQty: 3, wasteReason: '   ' });
    const l2 = mkLine('SHIFT_2', { wasteQty: 0, wasteReason: 'Tidak ada rusak' });
    const res = aggregateDailyReport({ date: '2026-11-16', shifts, items: [item], lines: [l1, l2] });
    expect(res.items[0].wasteReasons).toEqual([]);
  });

  it('menghapus spasi di awal dan akhir alasan rusak', () => {
    const shifts = { SHIFT_1: mkShift('SHIFT_1', 'LOCKED'), SHIFT_2: mkShift('SHIFT_2', 'NOT_CREATED') };
    const l1 = mkLine('SHIFT_1', { wasteQty: 1, wasteReason: '  Botol pecah  ' });
    const res = aggregateDailyReport({ date: '2026-11-16', shifts, items: [item], lines: [l1] });
    expect(res.items[0].wasteReasons).toEqual(['Shift 1: Botol pecah']);
  });
});
