import { expect, test, type Page } from '@playwright/test'
import readXlsxFile from 'read-excel-file/node'
import writeExcelFile, { type Cell, type SheetData } from 'write-excel-file/universal'

const MOCK_SUPABASE = 'http://127.0.0.1:54321'
const ADMIN_ID = '00000000-0000-4000-8000-000000000001'
const BARISTA_ID = '00000000-0000-4000-8000-000000000002'
const ITEM_ID = '11111111-1111-4111-8111-111111111111'

interface MockState {
  monthlyPurchases: Record<string, unknown>[]
}

async function setupMockSupabase(
  page: Page,
  role: 'ADMIN' | 'BARISTA',
  state: MockState,
): Promise<void> {
  const userId = role === 'ADMIN' ? ADMIN_ID : BARISTA_ID
  const fullName = role === 'ADMIN' ? 'Admin Uji' : 'Barista Uji'
  const email = role === 'ADMIN' ? 'admin@test.local' : 'barista@test.local'

  // Seed Supabase session in localStorage before app loads
  const session = {
    access_token: 'mock-access-token',
    refresh_token: 'mock-refresh-token',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: 'bearer',
    user: {
      id: userId,
      aud: 'authenticated',
      role: 'authenticated',
      email,
    },
  }

  await page.addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, JSON.stringify(value))
    },
    { key: 'sb-127-auth-token', value: session },
  )

  await page.route(`${MOCK_SUPABASE}/**`, async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname
    const method = req.method()

    // Auth endpoints
    if (path.startsWith('/auth/v1/user')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(session.user),
      })
    }
    if (path.startsWith('/auth/v1/token')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(session),
      })
    }

    // Profile
    if (path === '/rest/v1/profiles') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: userId,
          full_name: fullName,
          role,
          is_active: true,
        }),
      })
    }

    // Monthly revenues
    if (path === '/rest/v1/monthly_revenues') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'rev-1',
            period_month: '2026-11-01',
            omzet_moka: 25000000,
            tax: 2500000,
            gofood: 3500000,
            shopee_food: 1500000,
            nett_income: 27500000,
            notes: 'Rekap November',
            created_at: '2026-11-28T00:00:00Z',
            updated_at: '2026-11-28T00:00:00Z',
          },
        ]),
      })
    }

    // Master items
    if (path === '/rest/v1/items') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: ITEM_ID,
            code: 'ESP01',
            name: 'Espresso Blend',
            base_unit_id: 'unit-1',
            is_active: true,
            units: { name: 'Gram', symbol: 'gr' },
            categories: { name: 'Biji Kopi' },
          },
        ]),
      })
    }

    // Monthly purchases
    if (path === '/rest/v1/monthly_purchases') {
      if (method === 'POST') {
        const body = req.postDataJSON() as Record<string, unknown>
        const planned = Number(body.planned_qty ?? 0)
        const unitPrice = body.unit_price === null ? null : Number(body.unit_price)
        const total = unitPrice === null ? null : Math.round(planned * unitPrice * 100) / 100
        const created = {
          id: `mp-${state.monthlyPurchases.length + 1}`,
          period_month: body.period_month,
          item_id: body.item_id,
          qty_product: body.qty_product ?? null,
          planned_qty: planned,
          unit_price: unitPrice,
          total_price: total,
          budget: total,
          cost: Number(body.cost ?? 0),
          actual_qty: Number(body.actual_qty ?? 0),
          transaction_date: body.transaction_date ?? null,
          vendor: body.vendor ?? null,
          paid_by: body.paid_by ?? null,
          notes: body.notes ?? null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          items: {
            code: 'ESP01',
            name: 'Espresso Blend',
            units: { symbol: 'gr', name: 'Gram' },
            categories: { name: 'Biji Kopi' },
          },
        }
        state.monthlyPurchases.unshift(created)
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify([created]),
        })
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(state.monthlyPurchases),
      })
    }

    // Shifts & shift reports
    if (path === '/rest/v1/shifts') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { id: 'shift-1', code: 'SHIFT_1', name: 'Shift 1 (Pagi)', start_time: '07:00', end_time: '15:00' },
          { id: 'shift-2', code: 'SHIFT_2', name: 'Shift 2 (Sore)', start_time: '15:00', end_time: '23:00' },
        ]),
      })
    }
    if (path === '/rest/v1/units') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{ id: 'unit-1', symbol: 'gr' }]),
      })
    }
    if (path === '/rest/v1/shift_reports') {
      const accept = req.headers()['accept'] ?? ''
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: accept.includes('vnd.pgrst.object') ? 'null' : '[]',
      })
    }

    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '[]',
    })
  })
}

test('ADMIN dapat export Revenue (.xlsx) dan import 1 baris Belanja Bulanan dari template', async ({
  page,
}) => {
  const state: MockState = { monthlyPurchases: [] }
  await setupMockSupabase(page, 'ADMIN', state)

  // 1) Export Revenue
  await page.goto('/pendapatan')
  await expect(page.getByRole('heading', { name: 'Pendapatan Bulanan' })).toBeVisible()
  await expect(page.getByText('Rekap November')).toBeVisible()

  const revDownloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Ekspor Excel' }).click()
  const revDownload = await revDownloadPromise
  expect(revDownload.suggestedFilename()).toMatch(/^pendapatan-bulanan-.*\.xlsx$/)

  const revPath = await revDownload.path()
  expect(revPath).toBeTruthy()
  const revSheets = await readXlsxFile(revPath!)
  const revSheet = revSheets.find((s) => s.sheet === 'Rekapan Bulanan')
  expect(revSheet).toBeDefined()
  expect(
    revSheet!.data.some((r) => r.includes('TOTAL') && r.includes(27500000)),
  ).toBe(true)

  // 2) Download Template Belanja Bulanan & Import 1 baris valid
  await page.goto('/belanja-bulanan')
  await expect(page.getByRole('heading', { name: 'Belanja Bulanan' })).toBeVisible()

  const tplDownloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download Template' }).click()
  const tplDownload = await tplDownloadPromise
  expect(tplDownload.suggestedFilename()).toMatch(/^template-belanja-bulanan-.*\.xlsx$/)

  const tplPath = await tplDownload.path()
  const tplSheets = await readXlsxFile(tplPath!)
  expect(tplSheets.map((s) => s.sheet)).toEqual(['Budget 2026', 'Petunjuk'])

  // Append 1 valid row below the [CONTOH] row in the downloaded template
  const budgetSheet = tplSheets.find((s) => s.sheet === 'Budget 2026')!
  const toCell = (val: unknown): Cell => {
    if (val === null || val === undefined || val === '') return null
    if (typeof val === 'number') return { value: val, type: Number }
    return { value: String(val), type: String }
  }
  const sheetData: SheetData = [
    ...budgetSheet.data.map((row) => row.map(toCell)),
    [
      'ESP01',
      'Espresso Blend',
      '1 kg / pack',
      5,
      185000,
      925000,
      5,
      '2026-11-15',
      'Roastery Uji',
      'Kas Toko',
      'Impor E2E',
    ].map(toCell),
  ]
  const filledBlob = await writeExcelFile([{ sheet: 'Budget 2026', data: sheetData }]).toBlob()
  const filledBuffer = Buffer.from(await filledBlob.arrayBuffer())

  await page.getByRole('button', { name: 'Impor Excel' }).click()
  await page.setInputFiles('#excel-import-file', {
    name: 'belanja-import.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: filledBuffer,
  })

  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('1 baris valid')
  await expect(dialog).toContainText('1 baris contoh dilewati')
  await dialog.getByRole('button', { name: 'Simpan 1 baris valid' }).click()
  await expect(dialog).toContainText('Impor selesai')
  await expect(dialog).toContainText('1 baris berhasil disimpan')
  await dialog.getByRole('button', { name: 'Tutup' }).click()

  await expect(page.getByText('Roastery Uji')).toBeVisible()
  expect(state.monthlyPurchases).toHaveLength(1)
})

test('BARISTA tidak bisa buka import dan tidak bisa export Revenue (termasuk via direct URL)', async ({
  page,
}) => {
  const state: MockState = { monthlyPurchases: [] }
  await setupMockSupabase(page, 'BARISTA', state)

  // Direct URL to Revenue must be blocked
  await page.goto('/pendapatan')
  await expect(page.getByText(/akses dibatasi|tidak memiliki akses|akses ditolak/i)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ekspor Excel' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Impor Excel' })).toHaveCount(0)

  // Direct URL to Belanja Bulanan must be blocked
  await page.goto('/belanja-bulanan')
  await expect(page.getByText(/akses dibatasi|tidak memiliki akses|akses ditolak/i)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Impor Excel' })).toHaveCount(0)

  // On Shift page, BARISTA can export own Daily Report, but CANNOT import or download template
  await page.goto('/shift')
  await expect(page.getByRole('heading', { name: 'Laporan Shift' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ekspor Excel Bulanan' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Impor Excel' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Download Template' })).toHaveCount(0)
})
