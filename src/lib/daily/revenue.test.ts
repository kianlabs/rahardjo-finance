import { describe, expect, it } from 'vitest';
import type { ShiftCode, ShiftStatus, ShiftSummary } from './aggregate';
import { aggregateRevenue, formatRupiah, roundToCents } from './revenue';

const mkShift = (shiftCode: ShiftCode, status: ShiftStatus): ShiftSummary => ({
  shiftCode,
  shiftName: shiftCode === 'SHIFT_1' ? 'Shift 1' : 'Shift 2',
  status,
  inchargeName: null,
  notes: null,
  submittedAt: null,
});

describe('aggregateRevenue', () => {
  it('should sum decimal amounts to 0.3 when shifts are 0.1 and 0.2', () => {
    // Arrange
    const shifts = { SHIFT_1: mkShift('SHIFT_1', 'SUBMITTED'), SHIFT_2: mkShift('SHIFT_2', 'SUBMITTED') };
    // Act
    const result = aggregateRevenue(shifts, { SHIFT_1: 0.1, SHIFT_2: 0.2 });
    // Assert
    expect(result.totalFinal).toBe(0.3);
  });

  it('should exclude DRAFT amount from total but keep it with isDraft true', () => {
    // Arrange
    const shifts = { SHIFT_1: mkShift('SHIFT_1', 'SUBMITTED'), SHIFT_2: mkShift('SHIFT_2', 'DRAFT') };
    // Act
    const result = aggregateRevenue(shifts, { SHIFT_1: 1000, SHIFT_2: 500 });
    // Assert
    expect(result.totalFinal).toBe(1000);
    expect(result.shifts[1]).toMatchObject({ amount: 500, isDraft: true, status: 'DRAFT' });
  });

  it('should include LOCKED amount in total with isDraft false', () => {
    // Arrange
    const shifts = { SHIFT_1: mkShift('SHIFT_1', 'LOCKED'), SHIFT_2: mkShift('SHIFT_2', 'SUBMITTED') };
    // Act
    const result = aggregateRevenue(shifts, { SHIFT_1: 1200.5, SHIFT_2: 300.25 });
    // Assert
    expect(result.totalFinal).toBe(1500.75);
    expect(result.shifts[0]).toMatchObject({ isDraft: false, status: 'LOCKED' });
  });

  it('should return null amount when a non-NOT_CREATED shift has no row', () => {
    // Arrange
    const shifts = { SHIFT_1: mkShift('SHIFT_1', 'SUBMITTED'), SHIFT_2: mkShift('SHIFT_2', 'DRAFT') };
    // Act
    const result = aggregateRevenue(shifts, { SHIFT_1: 800 });
    // Assert
    expect(result.shifts[1]).toMatchObject({ amount: null, isDraft: false });
    expect(result.totalFinal).toBe(800);
  });

  it('should return null amount and zero total when shift is NOT_CREATED even with a stray amount', () => {
    // Arrange
    const shifts = { SHIFT_1: mkShift('SHIFT_1', 'NOT_CREATED'), SHIFT_2: mkShift('SHIFT_2', 'NOT_CREATED') };
    // Act
    const result = aggregateRevenue(shifts, { SHIFT_1: 999 });
    // Assert
    expect(result.shifts[0]).toMatchObject({ amount: null, status: 'NOT_CREATED', isDraft: false });
    expect(result.totalFinal).toBe(0);
  });

  it('should return SHIFT_1 before SHIFT_2 and keep shift names', () => {
    // Arrange
    const shifts = { SHIFT_1: mkShift('SHIFT_1', 'LOCKED'), SHIFT_2: mkShift('SHIFT_2', 'LOCKED') };
    // Act
    const result = aggregateRevenue(shifts, {});
    // Assert
    expect(result.shifts.map((s) => s.shiftCode)).toEqual(['SHIFT_1', 'SHIFT_2']);
    expect(result.shifts.map((s) => s.shiftName)).toEqual(['Shift 1', 'Shift 2']);
  });

  it('should return total 0 for empty input', () => {
    // Arrange
    const shifts = { SHIFT_1: mkShift('SHIFT_1', 'NOT_CREATED'), SHIFT_2: mkShift('SHIFT_2', 'NOT_CREATED') };
    // Act
    const result = aggregateRevenue(shifts, {});
    // Assert
    expect(result.totalFinal).toBe(0);
    expect(result.shifts).toHaveLength(2);
  });
});

describe('roundToCents', () => {
  it('should round 0.1 + 0.2 to 0.3 instead of 0.30000000000000004', () => {
    expect(roundToCents(0.1 + 0.2)).toBe(0.3);
  });

  it('should round to two decimals', () => {
    expect(roundToCents(1.234)).toBe(1.23);
    expect(roundToCents(1.236)).toBe(1.24);
  });
});

describe('formatRupiah', () => {
  it('should format whole amounts with id-ID thousand separators', () => {
    expect(formatRupiah(1500000)).toBe('Rp 1.500.000');
  });

  it('should show decimals with a comma when value has cents', () => {
    expect(formatRupiah(0.3)).toBe('Rp 0,3');
    expect(formatRupiah(1234.5)).toBe('Rp 1.234,5');
  });
});
