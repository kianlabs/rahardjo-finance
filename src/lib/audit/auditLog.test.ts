import { describe, expect, it } from 'vitest'
import {
  AUDIT_SELECT_COLUMNS,
  fetchAuditTrail,
  formatAuditLinesSummary,
  formatAuditTimestamp,
  formatMovementBadge,
  formatMovementType,
  formatReferenceType,
  mapDbRecordToAuditRecord,
} from './auditLog'

describe('auditLog', () => {
  describe('formatMovementType', () => {
    it('mengubah movement_type ke label Bahasa Indonesia yang sesuai', () => {
      expect(formatMovementType('OPENING_BALANCE')).toBe('Saldo Awal')
      expect(formatMovementType('GOODS_RECEIVING')).toBe('Penerimaan Barang')
      expect(formatMovementType('GOODS_RECEIPT_REVERSAL')).toBe('Pembatalan Penerimaan')
      expect(formatMovementType('INTERNAL_TRANSFER')).toBe('Transfer Antar Lokasi')
      expect(formatMovementType('SOLD_CONSUMPTION')).toBe('Konsumsi Terjual')
      expect(formatMovementType('CALIBRATION')).toBe('Kalibrasi Mesin')
      expect(formatMovementType('WASTE')).toBe('Waste / Terbuang')
      expect(formatMovementType('EXPIRED')).toBe('Kedaluwarsa')
      expect(formatMovementType('STOCKTAKE_ADJUSTMENT')).toBe('Penyesuaian Opname')
    })

    it('mengembalikan string aslinya jika tipe tidak terdaftar', () => {
      expect(formatMovementType('CUSTOM_TYPE')).toBe('CUSTOM_TYPE')
      expect(formatMovementType('')).toBe('Tidak Diketahui')
    })
  })

  describe('formatReferenceType', () => {
    it('mengubah reference_type ke label Bahasa Indonesia yang sesuai', () => {
      expect(formatReferenceType('GOODS_RECEIPT')).toBe('Penerimaan Barang (GR)')
      expect(formatReferenceType('SHIFT_REPORT')).toBe('Laporan Shift')
      expect(formatReferenceType('INTERNAL_TRANSFER')).toBe('Transfer Antar Lokasi')
      expect(formatReferenceType('STOCKTAKE')).toBe('Stock Opname')
      expect(formatReferenceType('MANUAL_ADJUSTMENT')).toBe('Penyesuaian Manual')
    })

    it('mengembalikan strip "-" untuk nilai kosong atau null', () => {
      expect(formatReferenceType(null)).toBe('-')
      expect(formatReferenceType(undefined)).toBe('-')
      expect(formatReferenceType('')).toBe('-')
    })
  })

  describe('formatMovementBadge', () => {
    it('menghasilkan kelas CSS badge yang sesuai untuk setiap kategori mutasi', () => {
      expect(formatMovementBadge('GOODS_RECEIVING').text).toBe('text-emerald-700')
      expect(formatMovementBadge('SOLD_CONSUMPTION').text).toBe('text-blue-700')
      expect(formatMovementBadge('INTERNAL_TRANSFER').text).toBe('text-indigo-700')
      expect(formatMovementBadge('CALIBRATION').text).toBe('text-amber-700')
      expect(formatMovementBadge('WASTE').text).toBe('text-rose-700')
      expect(formatMovementBadge('EXPIRED').text).toBe('text-rose-700')
      expect(formatMovementBadge('STOCKTAKE_ADJUSTMENT').text).toBe('text-purple-700')
      expect(formatMovementBadge('UNKNOWN').text).toBe('text-coffee-700')
    })
  })

  describe('formatAuditTimestamp', () => {
    it('memformat string tanggal ISO menjadi representasi waktu terbaca', () => {
      const formatted = formatAuditTimestamp('2026-11-17T08:30:00.000Z')
      expect(formatted).not.toBe('-')
      expect(formatted).toMatch(/17/)
      expect(formatted).toMatch(/2026/)
    })

    it('mengembalikan "-" jika tanggal kosong', () => {
      expect(formatAuditTimestamp('')).toBe('-')
    })

    it('mengembalikan string asli jika tanggal invalid', () => {
      expect(formatAuditTimestamp('invalid-date')).toBe('invalid-date')
    })
  })

  describe('formatAuditLinesSummary', () => {
    it('menggabungkan rincian item dengan jumlah dan simbol satuan', () => {
      const lines = [
        {
          id: 'l1',
          itemId: 'i1',
          itemName: 'Biji Arabica',
          quantity: 2.5,
          unitSymbol: 'kg',
          baseQuantity: 2500,
        },
        {
          id: 'l2',
          itemId: 'i2',
          itemName: 'Susu UHT',
          quantity: 10,
          unitSymbol: 'liter',
          baseQuantity: 10000,
        },
      ]

      const summary = formatAuditLinesSummary(lines)
      expect(summary).toBe('Biji Arabica (2.5 kg), Susu UHT (10 liter)')
    })

    it('mengembalikan "-" jika lines kosong', () => {
      expect(formatAuditLinesSummary([])).toBe('-')
    })
  })

  describe('mapDbRecordToAuditRecord', () => {
    it('memetakan data mentah Supabase ke AuditRecord dengan benar', () => {
      const raw = {
        id: 'mov-123',
        movement_number: 'MOV-20261117-001',
        movement_type: 'GOODS_RECEIVING',
        reference_type: 'GOODS_RECEIPT',
        reference_id: 'rec-456',
        from_location_id: null,
        to_location_id: 'loc-1',
        notes: 'Penerimaan stok mingguan',
        created_at: '2026-11-17T09:00:00Z',
        inventory_movement_lines: [
          {
            id: 'line-1',
            item_id: 'item-1',
            quantity: 5,
            base_quantity: 5,
            items: { code: 'SYR-VAN', name: 'Vanilla Syrup' },
            units: { symbol: 'btl', name: 'Botol' },
          },
        ],
      }

      const mapped = mapDbRecordToAuditRecord(raw)
      expect(mapped.id).toBe('mov-123')
      expect(mapped.movementNumber).toBe('MOV-20261117-001')
      expect(mapped.movementTypeLabel).toBe('Penerimaan Barang')
      expect(mapped.referenceTypeLabel).toBe('Penerimaan Barang (GR)')
      expect(mapped.notes).toBe('Penerimaan stok mingguan')
      expect(mapped.linesCount).toBe(1)
      expect(mapped.lines[0].itemName).toBe('Vanilla Syrup')
      expect(mapped.lines[0].unitSymbol).toBe('btl')
      expect(mapped.itemsSummary).toBe('Vanilla Syrup (5 btl)')
    })
  })

  describe('AUDIT_SELECT_COLUMNS', () => {
    it('tidak pernah meminta unit_cost_snapshot (kolom biaya dicabut dari role authenticated)', () => {
      expect(AUDIT_SELECT_COLUMNS).not.toContain('unit_cost_snapshot')
      // Kolom yang masih boleh dibaca harus tetap ada.
      expect(AUDIT_SELECT_COLUMNS).toContain('inventory_movement_lines')
      expect(AUDIT_SELECT_COLUMNS).toContain('base_quantity')
    })
  })

  describe('fetchAuditTrail', () => {
    it('memuat daftar riwayat audit dan memetakan hasilnya dengan benar', async () => {
      const mockRows = [
        {
          id: 'm-1',
          movement_number: 'MOV-001',
          movement_type: 'SOLD_CONSUMPTION',
          reference_type: 'SHIFT_REPORT',
          notes: 'Penjualan Shift Pagi',
          created_at: '2026-11-17T11:00:00Z',
          inventory_movement_lines: [],
        },
      ]

      const mockSupabase = {
        from: (table: string) => {
          expect(table).toBe('inventory_movements')
          return {
            select: () => ({
              order: () => ({
                limit: async (limit: number) => {
                  expect(limit).toBe(25)
                  return { data: mockRows, error: null }
                },
              }),
            }),
          }
        },
      }

      const result = await fetchAuditTrail(mockSupabase, { limit: 25 })
      expect(result.error).toBeNull()
      expect(result.data).toHaveLength(1)
      expect(result.data?.[0].movementNumber).toBe('MOV-001')
      expect(result.data?.[0].movementTypeLabel).toBe('Konsumsi Terjual')
    })

    it('mendukung filter berdasarkan movementType', async () => {
      let filteredType = ''
      const mockSupabase = {
        from: () => ({
          select: () => ({
            order: () => ({
              limit: () => ({
                eq: async (col: string, val: string) => {
                  expect(col).toBe('movement_type')
                  filteredType = val
                  return { data: [], error: null }
                },
              }),
            }),
          }),
        }),
      }

      const result = await fetchAuditTrail(mockSupabase, { movementType: 'WASTE' })
      expect(result.error).toBeNull()
      expect(filteredType).toBe('WASTE')
    })

    it('mengembalikan error jika query database mengembalikan kesalahan', async () => {
      const mockSupabase = {
        from: () => ({
          select: () => ({
            order: () => ({
              limit: async () => ({
                data: null,
                error: { message: 'Database query timeout' },
              }),
            }),
          }),
        }),
      }

      const result = await fetchAuditTrail(mockSupabase)
      expect(result.data).toBeNull()
      expect(result.error).toBe('Gagal memuat audit log: Database query timeout')
    })
  })
})
