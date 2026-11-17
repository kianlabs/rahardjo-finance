import { describe, expect, it, vi } from 'vitest'
import {
  BACKUP_TABLES,
  createBackupPayload,
  downloadBackupJson,
  executeBackupNow,
  type BackupPayload,
  type SupabaseLikeClient,
} from './backupNow'

describe('backupNow', () => {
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

  describe('executeBackupNow', () => {
    it('mengambil seluruh tabel yang ditentukan dan mengembalikan hasil cadangan', async () => {
      const mockDb: Record<string, unknown[]> = {
        items: [{ id: 'item-1', name: 'Kopi' }],
        categories: [{ id: 'cat-1', name: 'Minuman' }],
        units: [{ id: 'unit-1', symbol: 'kg' }],
        storage_locations: [{ id: 'loc-1', name: 'Bar' }],
        shift_reports: [{ id: 'sr-1', report_date: '2026-11-17' }],
        inventory_movements: [{ id: 'mov-1', movement_type: 'GOODS_RECEIVING' }],
        expenses: [{ id: 'exp-1', amount: 50000 }],
      }

      const requestedTables: string[] = []

      const mockSupabase: SupabaseLikeClient = {
        from: (table: string) => {
          requestedTables.push(table)
          return {
            select: async () => ({
              data: mockDb[table] || [],
              error: null,
            }),
          }
        },
      }

      const result = await executeBackupNow(mockSupabase, {
        download: false,
        timestamp: '2026-11-17T10:00:00.000Z',
      })

      expect(requestedTables).toEqual([...BACKUP_TABLES])
      expect(result.totalRecords).toBe(7)
      expect(result.tableCounts).toEqual({
        items: 1,
        categories: 1,
        units: 1,
        storage_locations: 1,
        shift_reports: 1,
        inventory_movements: 1,
        expenses: 1,
      })
      expect(result.filename).toBe('rahardjo-finance-backup-2026-11-17-10-00-00.json')
      expect(result.payload.metadata.version).toBe('1.0')
      expect(result.payload.tables.items).toHaveLength(1)
    })

    it('melempar error jika salah satu tabel gagal diambil dari database', async () => {
      const mockSupabase: SupabaseLikeClient = {
        from: (table: string) => {
          if (table === 'inventory_movements') {
            return {
              select: async () => ({
                data: null,
                error: { message: 'Permission denied on inventory_movements' },
              }),
            }
          }
          return {
            select: async () => ({
              data: [],
              error: null,
            }),
          }
        },
      }

      await expect(
        executeBackupNow(mockSupabase, { download: false })
      ).rejects.toThrowError('Gagal mencadangkan tabel inventory_movements: Permission denied on inventory_movements')
    })

    it('mendukung custom tabel dan opsi filename', async () => {
      const mockSupabase: SupabaseLikeClient = {
        from: () => ({
          select: async () => ({
            data: [{ id: 100 }],
            error: null,
          }),
        }),
      }

      const result = await executeBackupNow(mockSupabase, {
        download: false,
        tables: ['items'],
        filename: 'custom-name.json',
      })

      expect(result.filename).toBe('custom-name.json')
      expect(result.totalRecords).toBe(1)
      expect(result.tableCounts).toEqual({ items: 1 })
    })

    it('memanggil downloadBackupJson secara otomatis saat download tidak dimatikan', async () => {
      const mockSupabase: SupabaseLikeClient = {
        from: () => ({
          select: async () => ({
            data: [],
            error: null,
          }),
        }),
      }

      const result = await executeBackupNow(mockSupabase, {
        download: true,
        tables: ['items'],
      })

      expect(result.filename).toContain('rahardjo-finance-backup-')
      expect(result.totalRecords).toBe(0)
    })
  })
})
