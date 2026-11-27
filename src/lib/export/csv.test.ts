import { describe, expect, it, vi } from 'vitest'
import {
  downloadCsv,
  escapeCsvField,
  exportDailyReportCsv,
  exportFinanceSummaryCsv,
  exportMonthlyUsageCsv,
  generateCsv,
} from './csv'
import type { DailyItemRow, DailyReportAggregate } from '../daily/aggregate'
import type { MonthClose } from '../finance/api'
import type { PnlView } from '../finance/calc'
import type { MonthlyItemUsage } from '../monthly/types'

describe('CSV Export Module', () => {
  describe('escapeCsvField', () => {
    it('returns empty string for null and undefined', () => {
      expect(escapeCsvField(null)).toBe('')
      expect(escapeCsvField(undefined)).toBe('')
    })

    it('converts numbers to string without quoting if no special characters', () => {
      expect(escapeCsvField(123)).toBe('123')
      expect(escapeCsvField(0)).toBe('0')
      expect(escapeCsvField(-45.67)).toBe('-45.67')
    })

    it('returns plain strings as-is', () => {
      expect(escapeCsvField('Kopi Susu')).toBe('Kopi Susu')
      expect(escapeCsvField('100% Arabica')).toBe('100% Arabica')
      expect(escapeCsvField('')).toBe('')
    })

    it('encloses in quotes when comma is present', () => {
      expect(escapeCsvField('Jakarta, Indonesia')).toBe('"Jakarta, Indonesia"')
      expect(escapeCsvField('a,b,c')).toBe('"a,b,c"')
    })

    it('encloses in quotes and escapes internal double quotes', () => {
      expect(escapeCsvField('Kopi "Gayo"')).toBe('"Kopi ""Gayo"""')
      expect(escapeCsvField('"Quoted"')).toBe('"""Quoted"""')
      expect(escapeCsvField('He said: "Hello"')).toBe('"He said: ""Hello"""')
    })

    it('encloses in quotes when line breaks are present', () => {
      expect(escapeCsvField('Line 1\nLine 2')).toBe('"Line 1\nLine 2"')
      expect(escapeCsvField('Line 1\r\nLine 2')).toBe('"Line 1\r\nLine 2"')
      expect(escapeCsvField('Line 1\rLine 2')).toBe('"Line 1\rLine 2"')
    })

    it('handles combination of quotes, commas, and newlines', () => {
      const complex = 'Item "A",\nPrice: 10,000'
      expect(escapeCsvField(complex)).toBe('"Item ""A"",\nPrice: 10,000"')
    })
  })

  describe('generateCsv', () => {
    it('returns empty string when headers and rows are empty', () => {
      expect(generateCsv([], [])).toBe('')
    })

    it('formats headers only when rows are empty', () => {
      expect(generateCsv(['Name', 'Age', 'City'], [])).toBe('Name,Age,City')
    })

    it('formats rows without headers if headers array is empty', () => {
      const rows = [
        ['Alice', 25],
        ['Bob', 30],
      ]
      expect(generateCsv([], rows)).toBe('Alice,25\r\nBob,30')
    })

    it('generates standard RFC 4180 CSV with CRLF delimiter', () => {
      const headers = ['ID', 'Nama', 'Harga']
      const rows = [
        [1, 'Espresso', 18000],
        [2, 'Latte, Ice', 24000],
        [3, 'Special "Blend"', 30000],
      ]
      const expected =
        'ID,Nama,Harga\r\n' +
        '1,Espresso,18000\r\n' +
        '2,"Latte, Ice",24000\r\n' +
        '3,"Special ""Blend""",30000'

      expect(generateCsv(headers, rows)).toBe(expected)
    })

    it('escapes header fields containing special characters', () => {
      const headers = ['Item, Name', 'Notes "Internal"']
      const rows = [['Coffee', 'Fresh']]
      expect(generateCsv(headers, rows)).toBe(
        '"Item, Name","Notes ""Internal"""\r\nCoffee,Fresh'
      )
    })

    it('correctly handles null and undefined cell values', () => {
      const headers = ['A', 'B', 'C']
      const rows = [['val1', null, undefined]]
      expect(generateCsv(headers, rows)).toBe('A,B,C\r\nval1,,')
    })
  })

  describe('downloadCsv', () => {
    it('safely no-ops when window or document is undefined', () => {
      expect(() => downloadCsv('test.csv', 'a,b\r\n1,2')).not.toThrow()
    })

    it('creates Blob with UTF-8 BOM and triggers anchor download in browser DOM', () => {
      const clickMock = vi.fn()
      const appendChildMock = vi.fn()
      const removeChildMock = vi.fn()
      const setAttributeMock = vi.fn()
      const createObjectURLMock = vi.fn().mockReturnValue('blob:http://localhost/dummy')
      const revokeObjectURLMock = vi.fn()

      const fakeLink = {
        setAttribute: setAttributeMock,
        click: clickMock,
        style: {},
      }

      const fakeDocument = {
        createElement: vi.fn().mockReturnValue(fakeLink),
        body: {
          appendChild: appendChildMock,
          removeChild: removeChildMock,
        },
      }

      vi.stubGlobal('window', {})
      vi.stubGlobal('document', fakeDocument)
      vi.stubGlobal('URL', {
        createObjectURL: createObjectURLMock,
        revokeObjectURL: revokeObjectURLMock,
      })

      downloadCsv('laporan.csv', 'A,B\r\n1,2')

      expect(fakeDocument.createElement).toHaveBeenCalledWith('a')
      expect(setAttributeMock).toHaveBeenCalledWith('href', 'blob:http://localhost/dummy')
      expect(setAttributeMock).toHaveBeenCalledWith('download', 'laporan.csv')
      expect(appendChildMock).toHaveBeenCalledWith(fakeLink)
      expect(clickMock).toHaveBeenCalledTimes(1)
      expect(removeChildMock).toHaveBeenCalledWith(fakeLink)
      expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:http://localhost/dummy')

      vi.unstubAllGlobals()
    })
  })

  describe('exportDailyReportCsv', () => {
    const mockDailyRows: DailyItemRow[] = [
      {
        itemId: 'item-1',
        itemCode: 'BB-01',
        itemName: 'Biji Kopi Arabica',
        unitSymbol: 'kg',
        openingQty: 10,
        incoming1Qty: 5,
        incoming2Qty: 0,
        soldQty: 3.5,
        calibrationQty: 0.2,
        wasteQty: 0.1,
        wasteReasons: ['Tumpah saat grinding'],
        closingQty: 11.2,
        hasMismatch: false,
        mismatchMessage: null,
      },
      {
        itemId: 'item-2',
        itemCode: 'BB-02',
        itemName: 'Susu Fresh UHT',
        unitSymbol: 'liter',
        openingQty: 20,
        incoming1Qty: 0,
        incoming2Qty: 10,
        soldQty: 15,
        calibrationQty: 0,
        wasteQty: 1,
        wasteReasons: ['Basi', 'Kemasan sobek'],
        closingQty: 14,
        hasMismatch: true,
        mismatchMessage: 'Closing Shift 1 tidak sama dengan Opening Shift 2',
      },
    ]

    it('exports DailyItemRow array to valid CSV with headers and row data', () => {
      const csv = exportDailyReportCsv(mockDailyRows)
      const lines = csv.split('\r\n')

      expect(lines[0]).toBe(
        'No,Kode Bahan,Nama Bahan Baku,Satuan,Stok Awal,Masuk 1,Masuk 2,Terjual,Kalibrasi,Rusak,Stok Akhir,Alasan Rusak,Status Validasi'
      )
      expect(lines[1]).toBe(
        '1,BB-01,Biji Kopi Arabica,kg,10,5,0,3.5,0.2,0.1,11.2,Tumpah saat grinding,Valid'
      )
      expect(lines[2]).toBe(
        '2,BB-02,Susu Fresh UHT,liter,20,0,10,15,0,1,14,Basi; Kemasan sobek,Closing Shift 1 tidak sama dengan Opening Shift 2'
      )
    })

    it('accepts a DailyReportAggregate object directly', () => {
      const aggregate: DailyReportAggregate = {
        date: '2026-11-17',
        shifts: {
          SHIFT_1: {
            shiftCode: 'SHIFT_1',
            shiftName: 'Shift Pagi',
            status: 'SUBMITTED',
            inchargeName: 'Budi',
            notes: null,
            submittedAt: '2026-11-17T07:00:00Z',
          },
          SHIFT_2: {
            shiftCode: 'SHIFT_2',
            shiftName: 'Shift Sore',
            status: 'SUBMITTED',
            inchargeName: 'Siti',
            notes: null,
            submittedAt: '2026-11-17T15:00:00Z',
          },
        },
        items: [mockDailyRows[0]],
        includedShiftCodes: ['SHIFT_1', 'SHIFT_2'],
        draftShiftCodes: [],
      }

      const csv = exportDailyReportCsv(aggregate)
      expect(csv).toContain('BB-01')
      expect(csv).toContain('Biji Kopi Arabica')
    })

    it('triggers download when download option is set to true', () => {
      const appendChildMock = vi.fn()
      const removeChildMock = vi.fn()
      const clickMock = vi.fn()
      const setAttributeMock = vi.fn()

      vi.stubGlobal('window', {})
      vi.stubGlobal('document', {
        createElement: vi.fn().mockReturnValue({
          setAttribute: setAttributeMock,
          click: clickMock,
          style: {},
        }),
        body: { appendChild: appendChildMock, removeChild: removeChildMock },
      })
      vi.stubGlobal('URL', {
        createObjectURL: vi.fn().mockReturnValue('blob:mock'),
        revokeObjectURL: vi.fn(),
      })

      exportDailyReportCsv(mockDailyRows, {
        date: '2026-11-17',
        download: true,
      })

      expect(setAttributeMock).toHaveBeenCalledWith('download', 'laporan-harian-2026-11-17.csv')
      expect(clickMock).toHaveBeenCalled()

      vi.unstubAllGlobals()
    })
  })

  describe('exportMonthlyUsageCsv', () => {
    const mockMonthlyItems: MonthlyItemUsage[] = [
      {
        itemId: 'item-1',
        itemCode: 'BB-01',
        itemName: 'Biji Kopi Arabica',
        categoryId: 'cat-1',
        categoryName: 'Biji Kopi',
        unitSymbol: 'kg',
        soldQty: 80,
        calibrationQty: 5,
        wasteQty: 1,
        totalUsage: 85,
        monthlyUsageLimit: 100,
        monthlyWarningThreshold: 80,
        percentageOfLimit: 85.0,
        status: 'WARNING',
      },
      {
        itemId: 'item-2',
        itemCode: 'BB-02',
        itemName: 'Sirup Karamel',
        categoryId: null,
        categoryName: '',
        unitSymbol: 'botol',
        soldQty: 10,
        calibrationQty: 0,
        wasteQty: 0,
        totalUsage: 10,
        monthlyUsageLimit: null,
        monthlyWarningThreshold: null,
        percentageOfLimit: null,
        status: 'NO_LIMIT',
      },
    ]

    it('exports MonthlyItemUsage array with correct columns and fallback values', () => {
      const csv = exportMonthlyUsageCsv(mockMonthlyItems)
      const lines = csv.split('\r\n')

      expect(lines[0]).toBe(
        'No,Kode Bahan,Nama Bahan Baku,Kategori,Satuan,Terjual,Kalibrasi,Rusak,Total Pemakaian,Batas Bulanan,Ambang Peringatan,Persentase Batas (%),Status'
      )
      expect(lines[1]).toBe(
        '1,BB-01,Biji Kopi Arabica,Biji Kopi,kg,80,5,1,85,100,80,85.0%,WARNING'
      )
      expect(lines[2]).toBe(
        '2,BB-02,Sirup Karamel,-,botol,10,0,0,10,-,-,-,NO_LIMIT'
      )
    })

    it('accepts wrapped object with items and yearMonth', () => {
      const csv = exportMonthlyUsageCsv({
        items: [mockMonthlyItems[0]],
        yearMonth: '2026-11',
      })
      expect(csv).toContain('BB-01')
      expect(csv).toContain('Biji Kopi Arabica')
    })

    it('triggers download when download option is enabled', () => {
      const clickMock = vi.fn()
      const setAttributeMock = vi.fn()

      vi.stubGlobal('window', {})
      vi.stubGlobal('document', {
        createElement: vi.fn().mockReturnValue({
          setAttribute: setAttributeMock,
          click: clickMock,
          style: {},
        }),
        body: { appendChild: vi.fn(), removeChild: vi.fn() },
      })
      vi.stubGlobal('URL', {
        createObjectURL: vi.fn().mockReturnValue('blob:mock'),
        revokeObjectURL: vi.fn(),
      })

      exportMonthlyUsageCsv(mockMonthlyItems, {
        yearMonth: '2026-11',
        download: true,
      })

      expect(setAttributeMock).toHaveBeenCalledWith('download', 'rekap-bulanan-2026-11.csv')
      expect(clickMock).toHaveBeenCalled()

      vi.unstubAllGlobals()
    })
  })

  describe('exportFinanceSummaryCsv', () => {
    const mockPnl: PnlView = {
      recordedRevenue: 50000000,
      comparison40: 20000000,
      items: [
        {
          itemId: 'i-1',
          itemName: 'Espresso Blend',
          consumedBaseQty: 50,
          weightedAverageCost: 150000,
          actualHpp: 7500000,
        },
        {
          itemId: 'i-2',
          itemName: 'Susu Pasteurisasi',
          consumedBaseQty: 200,
          weightedAverageCost: 20000,
          actualHpp: 4000000,
        },
      ],
      hppStatus: 'ready',
      missingItemIds: [],
      actualHpp: 11500000,
      grossProfit: 38500000,
      incentiveRate: 0.05,
      taxRate: 0.1,
      incentive: 1925000,
      tax: 3850000,
      profitAfterIncentiveAndTax: 32725000,
      otherExpenses: 5000000,
    }

    it('exports financial summary metrics and itemized HPP calculation table', () => {
      const csv = exportFinanceSummaryCsv(mockPnl, 'November 2026')

      expect(csv).toContain('Periode,November 2026,Bulan laporan')
      expect(csv).toContain('Pendapatan Kotor,50000000')
      expect(csv).toContain('Perbandingan 40% Pendapatan,20000000')
      expect(csv).toContain('HPP Aktual,11500000,Status HPP: ready')
      expect(csv).toContain('Pengeluaran Tidak Langsung,5000000')
      expect(csv).toContain('Laba Kotor,38500000')
      expect(csv).toContain('Tarif Insentif,5.0%')
      expect(csv).toContain('Insentif,1925000')
      expect(csv).toContain('Tarif Pajak,10.0%')
      expect(csv).toContain('Pajak,3850000')
      expect(csv).toContain('Laba Setelah Insentif dan Pajak,32725000')

      // Check itemized HPP section
      expect(csv).toContain('Rincian HPP Item')
      expect(csv).toContain('1,Espresso Blend,50,150000,7500000')
      expect(csv).toContain('2,Susu Pasteurisasi,200,20000,4000000')
    })

    it('accepts MonthClose container object', () => {
      const monthClose: MonthClose = { pnl: mockPnl }
      const csv = exportFinanceSummaryCsv(monthClose, { monthLabel: 'November 2026' })
      expect(csv).toContain('Pendapatan Kotor,50000000')
      expect(csv).toContain('Periode,November 2026')
    })

    it('gracefully handles missing / uncalculated values', () => {
      const incompletePnl: PnlView = {
        recordedRevenue: 10000000,
        comparison40: 4000000,
        items: [
          {
            itemId: 'i-1',
            itemName: 'Item Baru',
            consumedBaseQty: 10,
            weightedAverageCost: null,
            actualHpp: null,
          },
        ],
        hppStatus: 'missing_cost',
        missingItemIds: ['i-1'],
        actualHpp: null,
        grossProfit: null,
        incentiveRate: null,
        taxRate: null,
        incentive: null,
        tax: null,
        profitAfterIncentiveAndTax: null,
        otherExpenses: 0,
      }

      const csv = exportFinanceSummaryCsv(incompletePnl)
      expect(csv).toContain('HPP Aktual,Belum dihitung,Status HPP: missing_cost')
      expect(csv).toContain('Laba Kotor,Belum dihitung')
      expect(csv).toContain('Tarif Insentif,Belum diatur')
      expect(csv).toContain('Insentif,Belum dihitung')
      expect(csv).toContain('Tarif Pajak,Belum diatur')
      expect(csv).toContain('Pajak,Belum dihitung')
      expect(csv).toContain('Laba Setelah Insentif dan Pajak,Belum dihitung')
      expect(csv).toContain('1,Item Baru,10,Belum ada biaya,Belum dihitung')
    })

    it('handles empty item list without error', () => {
      const emptyItemsPnl: PnlView = {
        ...mockPnl,
        items: [],
        actualHpp: null,
        hppStatus: 'empty',
      }
      const csv = exportFinanceSummaryCsv(emptyItemsPnl)
      expect(csv).not.toContain('Rincian HPP Item')
      expect(csv).toContain('Pendapatan Kotor,50000000')
    })

    it('triggers download when download option is passed', () => {
      const clickMock = vi.fn()
      const setAttributeMock = vi.fn()

      vi.stubGlobal('window', {})
      vi.stubGlobal('document', {
        createElement: vi.fn().mockReturnValue({
          setAttribute: setAttributeMock,
          click: clickMock,
          style: {},
        }),
        body: { appendChild: vi.fn(), removeChild: vi.fn() },
      })
      vi.stubGlobal('URL', {
        createObjectURL: vi.fn().mockReturnValue('blob:mock'),
        revokeObjectURL: vi.fn(),
      })

      exportFinanceSummaryCsv(mockPnl, {
        yearMonth: '2026-11',
        download: true,
      })

      expect(setAttributeMock).toHaveBeenCalledWith('download', 'laporan-keuangan-2026-11.csv')
      expect(clickMock).toHaveBeenCalled()

      vi.unstubAllGlobals()
    })
  })
})
