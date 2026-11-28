import { describe, expect, it, vi } from 'vitest'
import {
  BACKUP_TABLES,
  RPC_NOT_APPLIED_MESSAGE,
  createBackupPayload,
  downloadBackupJson,
  executeBackupNow,
  executeRestore,
  listBackupLogs,
  validateBackupPayload,
  type BackupPayload,
  type SupabaseLogsClient,
  type SupabaseRpcClient,
} from './backupNow'

function makeValidPayload(): BackupPayload {
  const tables: Record<string, unknown[]> = {}
  for (const table of BACKUP_TABLES) {
    tables[table] = []
  }
  tables.items = [{ id: 'item-1', code: 'ESP01', name: 'Biji Espresso' }]
  tables.categories = [{ id: 'cat-1', name: 'Biji Kopi' }]
  return {
    metadata: {
      version: '1.0',
      timestamp: '2026-11-18T08:00:00.000Z',
      tableCounts: { items: 1, categories: 1 },
      totalRecords: 2,
    },
    tables,
  }
}

describe('backupNow', () => {
  describe('BACKUP_TABLES', () => {
    it('mencakup semua 33 tabel bisnis termasuk tabel keuangan & gudang terbaru', () => {
      expect(BACKUP_TABLES).toHaveLength(33)
      for (const table of [
        'vendors',
        'item_unit_conversions',
        'goods_receipts',
        'goods_receipt_lines',
        'purchases',
        'purchase_lines',
        'payments',
        'shift_revenues',
        'budget_periods',
        'budget_lines',
        'stocktakes',
        'stocktake_lines',
        'shift_report_corrections',
        'application_settings',
        'profiles',
        'shifts',
        'shift_transfer_allocations',
        'shift_report_deletions',
        'monthly_revenues',
        'monthly_purchases',
        'warehouse_stocks',
        'daily_financial_recaps',
        'monthly_incentives',
      ]) {
        expect(BACKUP_TABLES).toContain(table)
      }
      // backup_logs sengaja tidak ikut dicadangkan (metadata).
      expect(BACKUP_TABLES).not.toContain('backup_logs')
    })
  })

  describe('createBackupPayload', () => {
    it('menghasilkan payload JSON terstruktur dengan versi 1.0 dan metadata yang valid', () => {
      const sampleData = {
        items: [
          { id: '1', code: 'BEANS', name: 'Arabica Beans' },
          { id: '2', code: 'MILK', name: 'Fresh Milk' },
        ],
        categories: [{ id: 'c1', name: 'Biji Kopi' }],
        units: [],
      }
      const customTime = '2026-11-17T08:30:00.000Z'

      const rawJson = createBackupPayload(sampleData, customTime)
      const parsed = JSON.parse(rawJson) as BackupPayload

      expect(parsed.metadata).toEqual({
        version: '1.0',
        timestamp: customTime,
        tableCounts: {
          items: 2,
          categories: 1,
          units: 0,
        },
        totalRecords: 3,
      })
      expect(parsed.tables).toEqual(sampleData)
    })

    it('menggunakan timestamp saat ini jika parameter timestamp tidak diberikan', () => {
      const rawJson = createBackupPayload({})
      const parsed = JSON.parse(rawJson) as BackupPayload

      expect(parsed.metadata.version).toBe('1.0')
      expect(typeof parsed.metadata.timestamp).toBe('string')
      expect(new Date(parsed.metadata.timestamp).getTime()).not.toBeNaN()
      expect(parsed.metadata.totalRecords).toBe(0)
      expect(parsed.tables).toEqual({})
    })

    it('menghitung total baris dan rincian tabel secara akurat dengan berbagai tipe array', () => {
      const sampleData = {
        t1: [1, 2, 3],
        t2: [{ a: 'test' }],
        t3: [],
        t4: Array(50).fill({ ok: true }),
      }

      const rawJson = createBackupPayload(sampleData)
      const parsed = JSON.parse(rawJson) as BackupPayload

      expect(parsed.metadata.totalRecords).toBe(54)
      expect(parsed.metadata.tableCounts).toEqual({
        t1: 3,
        t2: 1,
        t3: 0,
        t4: 50,
      })
    })

    it('menangani input array tidak valid pada nama tabel dengan nilai 0', () => {
      const sampleData = {
        invalidKey: null as unknown as unknown[],
      }

      const rawJson = createBackupPayload(sampleData)
      const parsed = JSON.parse(rawJson) as BackupPayload

      expect(parsed.metadata.totalRecords).toBe(0)
      expect(parsed.metadata.tableCounts.invalidKey).toBe(0)
    })
  })

  describe('downloadBackupJson', () => {
    it('membuat elemen anchor dan memicu trigger download di browser', () => {
      const clickMock = vi.fn()
      const setAttributeMock = vi.fn()
      const mockAnchor = {
        href: '',
        setAttribute: setAttributeMock,
        click: clickMock,
      }
      const appendChildMock = vi.fn()
      const removeChildMock = vi.fn()

      const createObjectURLMock = vi.fn().mockReturnValue('blob:http://localhost/mock-uuid')
      const revokeObjectURLMock = vi.fn()

      const originalWindow = globalThis.window
      const originalDocument = globalThis.document
      const originalCreateObjectURL = URL.createObjectURL
      const originalRevokeObjectURL = URL.revokeObjectURL

      try {
        globalThis.window = {} as unknown as Window & typeof globalThis
        globalThis.document = {
          body: {
            appendChild: appendChildMock,
            removeChild: removeChildMock,
          },
          createElement: vi.fn().mockReturnValue(mockAnchor),
        } as unknown as Document

        URL.createObjectURL = createObjectURLMock
        URL.revokeObjectURL = revokeObjectURLMock

        const filename = 'test-backup.json'
        const content = '{"test": true}'

        downloadBackupJson(filename, content)

        expect(createObjectURLMock).toHaveBeenCalled()
        expect(setAttributeMock).toHaveBeenCalledWith('download', filename)
        expect(appendChildMock).toHaveBeenCalledWith(mockAnchor)
        expect(clickMock).toHaveBeenCalled()
        expect(removeChildMock).toHaveBeenCalledWith(mockAnchor)
        expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:http://localhost/mock-uuid')
      } finally {
        globalThis.window = originalWindow
        globalThis.document = originalDocument
        URL.createObjectURL = originalCreateObjectURL
        URL.revokeObjectURL = originalRevokeObjectURL
      }
    })

    it('tidak melakukan operasi jika di luar lingkungan browser (SSR / Node)', () => {
      const originalWindow = globalThis.window
      const originalDocument = globalThis.document

      try {
        delete (globalThis as { window?: unknown }).window
        delete (globalThis as { document?: unknown }).document

        expect(() => downloadBackupJson('test.json', '{}')).not.toThrow()
      } finally {
        globalThis.window = originalWindow
        globalThis.document = originalDocument
      }
    })
  })

  describe('executeBackupNow (lewat RPC export_backup_data)', () => {
    it('memanggil RPC dan mengembalikan hasil cadangan lengkap', async () => {
      const rpcTables: Record<string, unknown[]> = {
        items: [{ id: 'item-1', name: 'Kopi' }],
        categories: [{ id: 'cat-1', name: 'Minuman' }],
      }
      const called: Array<{ fn: string; params?: Record<string, unknown> }> = []
      const mockSupabase: SupabaseRpcClient = {
        rpc: async (fn, params) => {
          called.push({ fn, params })
          return { data: rpcTables, error: null }
        },
      }

      const result = await executeBackupNow(mockSupabase, {
        download: false,
        timestamp: '2026-11-17T10:00:00.000Z',
      })

      expect(called).toEqual([{ fn: 'export_backup_data', params: undefined }])
      expect(result.totalRecords).toBe(2)
      expect(result.filename).toBe('rahardjo-finance-backup-2026-11-17-10-00-00.json')
      expect(result.payload.metadata.version).toBe('1.0')
      expect(result.payload.tables.items).toHaveLength(1)
    })

    it('memberi pesan migrasi yang jelas bila RPC belum diterapkan di database', async () => {
      const mockSupabase: SupabaseRpcClient = {
        rpc: async () => ({
          data: null,
          error: { message: 'Could not find the function public.export_backup_data', code: 'PGRST202' },
        }),
      }

      await expect(executeBackupNow(mockSupabase, { download: false })).rejects.toThrowError(
        RPC_NOT_APPLIED_MESSAGE
      )
    })

    it('melempar error database apa adanya bila RPC gagal karena alasan lain', async () => {
      const mockSupabase: SupabaseRpcClient = {
        rpc: async () => ({
          data: null,
          error: { message: 'Akses ditolak: backup hanya untuk ADMIN.', code: '42501' },
        }),
      }

      await expect(executeBackupNow(mockSupabase, { download: false })).rejects.toThrowError(
        'Gagal mencadangkan data: Akses ditolak: backup hanya untuk ADMIN.'
      )
    })
  })

  describe('validateBackupPayload', () => {
    it('menerima payload lengkap versi 1.0', () => {
      const result = validateBackupPayload(makeValidPayload())
      expect(result.ok).toBe(true)
    })

    it('menolak versi selain 1.0', () => {
      const payload = makeValidPayload()
      payload.metadata.version = '2.0' as '1.0'
      const result = validateBackupPayload(payload)
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.error).toMatch(/Versi file backup tidak didukung/)
    })

    it('menolak payload yang kehilangan satu tabel wajib', () => {
      const payload = makeValidPayload()
      delete payload.tables.payments
      const result = validateBackupPayload(payload)
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.error).toMatch(/tidak lengkap/)
    })

    it('menolak payload dengan tabel yang tidak dikenal', () => {
      const payload = makeValidPayload()
      payload.tables.tabel_asing = []
      const result = validateBackupPayload(payload)
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.error).toMatch(/tidak dikenal/)
    })

    it('menolak payload yang isi tabelnya bukan array', () => {
      const payload = makeValidPayload()
      payload.tables.items = 'bukan-array' as unknown as unknown[]
      const result = validateBackupPayload(payload)
      expect(result.ok).toBe(false)
    })

    it('menolak input yang bukan objek JSON', () => {
      expect(validateBackupPayload(null).ok).toBe(false)
      expect(validateBackupPayload('teks').ok).toBe(false)
      expect(validateBackupPayload([1, 2]).ok).toBe(false)
    })
  })

  describe('executeRestore', () => {
    it('memvalidasi lalu memanggil RPC restore_backup dan mengembalikan ringkasan', async () => {
      const called: Array<{ fn: string; params?: Record<string, unknown> }> = []
      const mockSupabase: SupabaseRpcClient = {
        rpc: async (fn, params) => {
          called.push({ fn, params })
          return {
            data: { restored: { items: 1 }, skipped: {}, total_restored: 1, total_skipped: 0 },
            error: null,
          }
        },
      }

      const payload = makeValidPayload()
      const summary = await executeRestore(mockSupabase, JSON.stringify(payload))

      expect(called).toHaveLength(1)
      expect(called[0].fn).toBe('restore_backup')
      expect(summary.totalRestored).toBe(1)
      expect(summary.totalSkipped).toBe(0)
    })

    it('menolak JSON yang rusak sebelum memanggil RPC', async () => {
      const mockSupabase: SupabaseRpcClient = {
        rpc: async () => ({ data: null, error: null }),
      }
      await expect(executeRestore(mockSupabase, '{bukan json')).rejects.toThrowError(
        'File backup tidak valid: bukan JSON yang benar.'
      )
    })

    it('menolak payload tidak lengkap tanpa memanggil RPC', async () => {
      const rpcMock = vi.fn(async () => ({ data: null, error: null }))
      const mockSupabase: SupabaseRpcClient = { rpc: rpcMock }
      const payload = makeValidPayload()
      delete payload.tables.vendors
      await expect(executeRestore(mockSupabase, JSON.stringify(payload))).rejects.toThrowError(
        /tidak lengkap/
      )
      expect(rpcMock).not.toHaveBeenCalled()
    })

    it('memberi pesan migrasi yang jelas bila RPC belum diterapkan', async () => {
      const mockSupabase: SupabaseRpcClient = {
        rpc: async () => ({
          data: null,
          error: { message: 'Could not find the function public.restore_backup', code: 'PGRST202' },
        }),
      }
      await expect(
        executeRestore(mockSupabase, JSON.stringify(makeValidPayload()))
      ).rejects.toThrowError(RPC_NOT_APPLIED_MESSAGE)
    })
  })

  describe('listBackupLogs', () => {
    it('memetakan baris backup_logs ke entri riwayat', async () => {
      const mockSupabase: SupabaseLogsClient = {
        from: (table: string) => {
          expect(table).toBe('backup_logs')
          return {
            select: () => ({
              order: () => ({
                limit: async () => ({
                  data: [
                    {
                      id: 'log-1',
                      created_at: '2026-11-18T08:00:00.000Z',
                      action: 'backup',
                      filename: null,
                      table_counts: { items: 1 },
                      total_records: 1,
                      status: 'success',
                      error_message: null,
                    },
                  ],
                  error: null,
                }),
              }),
            }),
          }
        },
      }

      const logs = await listBackupLogs(mockSupabase)
      expect(logs).toHaveLength(1)
      expect(logs[0].action).toBe('backup')
      expect(logs[0].totalRecords).toBe(1)
    })

    it('melempar error bila query riwayat gagal', async () => {
      const mockSupabase: SupabaseLogsClient = {
        from: () => ({
          select: () => ({
            order: () => ({
              limit: async () => ({ data: null, error: { message: 'boom' } }),
            }),
          }),
        }),
      }
      await expect(listBackupLogs(mockSupabase)).rejects.toThrowError(
        'Gagal memuat riwayat backup: boom'
      )
    })
  })
})
