import { expect, test, type Page } from '@playwright/test'

const MOCK_SUPABASE = 'http://127.0.0.1:54321'
const ADMIN_ID = '00000000-0000-4000-8000-000000000001'
const BARISTA_ID = '00000000-0000-4000-8000-000000000002'

interface MockRecapState {
  dailyRecaps: Record<string, unknown>[]
}

async function setupMockSupabase(
  page: Page,
  role: 'ADMIN' | 'BARISTA',
  state: MockRecapState,
): Promise<void> {
  const userId = role === 'ADMIN' ? ADMIN_ID : BARISTA_ID
  const fullName = role === 'ADMIN' ? 'Admin Uji' : 'Barista Uji'
  const email = role === 'ADMIN' ? 'admin@test.local' : 'barista@test.local'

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

    if (path === '/rest/v1/daily_financial_recaps') {
      if (role !== 'ADMIN') {
        return route.fulfill({
          status: 403,
          contentType: 'application/json',
          body: JSON.stringify({
            message: 'new row violates row-level security policy',
          }),
        })
      }

      if (method === 'GET') {
        const sorted = [...state.dailyRecaps].sort((a, b) =>
          String(b.entry_date).localeCompare(String(a.entry_date)),
        )
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(sorted),
        })
      }

      if (method === 'POST') {
        const body = req.postDataJSON() as Record<string, unknown>
        const now = new Date().toISOString()
        const created = {
          id: `recap-${state.dailyRecaps.length + 1}`,
          entry_date: body.entry_date,
          omzet_moka: Number(body.omzet_moka ?? 0),
          tax: Number(body.tax ?? 0),
          gofood: Number(body.gofood ?? 0),
          shopee_food: Number(body.shopee_food ?? 0),
          saldo_cash: Number(body.saldo_cash ?? 0),
          expense_listrik_air: Number(body.expense_listrik_air ?? 0),
          expense_wifi: Number(body.expense_wifi ?? 0),
          expense_operasional: Number(body.expense_operasional ?? 0),
          expense_iuran: Number(body.expense_iuran ?? 0),
          expense_gaji: Number(body.expense_gaji ?? 0),
          expense_pajak: Number(body.expense_pajak ?? 0),
          expense_sewa: Number(body.expense_sewa ?? 0),
          notes: body.notes ?? null,
          created_at: now,
          updated_at: now,
        }
        state.dailyRecaps.push(created)
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify(created),
        })
      }

      if (method === 'PATCH') {
        const idParam = url.searchParams.get('id') ?? ''
        const targetId = idParam.replace(/^eq\./, '')
        const body = req.postDataJSON() as Record<string, unknown>
        const idx = state.dailyRecaps.findIndex((r) => r.id === targetId)
        if (idx >= 0) {
          state.dailyRecaps[idx] = {
            ...state.dailyRecaps[idx],
            ...body,
            updated_at: new Date().toISOString(),
          }
        }
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(state.dailyRecaps[idx] ?? {}),
        })
      }

      if (method === 'DELETE') {
        const idParam = url.searchParams.get('id') ?? ''
        const targetId = idParam.replace(/^eq\./, '')
        state.dailyRecaps = state.dailyRecaps.filter((r) => r.id !== targetId)
        return route.fulfill({
          status: 204,
          contentType: 'application/json',
          body: '',
        })
      }
    }

    // Fallback for any background dashboard/preload queries
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    })
  })
}

test('ADMIN input harian November (Omzet 38.944.000, Nett 38.987.000, Pengeluaran 11.407.150) dan cek rekap bulanan + edit/hapus', async ({
  page,
}) => {
  const state: MockRecapState = { dailyRecaps: [] }
  await setupMockSupabase(page, 'ADMIN', state)

  await page.goto('/rekapan-keuangan')
  await expect(
    page.getByRole('heading', { name: 'Rekapan Keuangan', exact: true, level: 1 }),
  ).toBeVisible()

  // Input Hari 1: 2026-11-01
  await page.getByRole('button', { name: 'Tambah Input Harian' }).click()
  await page.locator('#recap-date').fill('2026-11-01')
  await page.locator('#recap-omzet-moka').fill('20000000')
  await page.locator('#recap-tax').fill('2000000')
  await page.locator('#recap-gofood').fill('2000000')
  await page.locator('#recap-shopee-food').fill('0')
  await page.locator('#recap-exp-listrik').fill('1500000')
  await page.locator('#recap-exp-wifi').fill('500000')
  await page.locator('#recap-exp-operasional').fill('2000000')
  await page.locator('#recap-exp-iuran').fill('407150')
  await page.locator('#recap-exp-gaji').fill('0')
  await page.locator('#recap-exp-pajak').fill('0')
  await page.locator('#recap-saldo-cash').fill('15000000')
  await page.getByRole('button', { name: 'Simpan rekapan' }).click()

  await expect(page.getByTestId('monthly-recap-row-2026-11')).toBeVisible()

  // Input Hari 2: 2026-11-02 (gabungan menjadi angka Rekapan November)
  await page.getByRole('button', { name: 'Tambah Input Harian' }).click()
  await page.locator('#recap-date').fill('2026-11-02')
  await page.locator('#recap-omzet-moka').fill('18944000')
  await page.locator('#recap-tax').fill('1894400')
  await page.locator('#recap-gofood').fill('1937400')
  await page.locator('#recap-shopee-food').fill('0')
  await page.locator('#recap-exp-listrik').fill('0')
  await page.locator('#recap-exp-wifi').fill('0')
  await page.locator('#recap-exp-operasional').fill('1000000')
  await page.locator('#recap-exp-iuran').fill('0')
  await page.locator('#recap-exp-gaji').fill('5000000')
  await page.locator('#recap-exp-pajak').fill('1000000')
  await page.locator('#recap-saldo-cash').fill('12000000')
  await page.getByRole('button', { name: 'Simpan rekapan' }).click()

  // Verifikasi baris Rekap Bulanan November 2026
  const novRow = page.getByTestId('monthly-recap-row-2026-11')
  await expect(novRow).toContainText('November 2026')
  await expect(novRow).toContainText('38.944.000') // Omzet Moka
  await expect(novRow).toContainText('38.987.000') // Nett Income
  await expect(novRow).toContainText('11.407.150') // Total Pengeluaran
  await expect(novRow).toContainText('27.579.850') // Laba & Cash Balancing
  await expect(novRow).toContainText('27.000.000') // Saldo Cash
  await expect(novRow).toContainText('579.850') // Selisih Cash Balancing
  await expect(novRow).toContainText('70,74%') // Presentase Profit

  // Verifikasi baris TOTAL cocok
  const totalRow = page.getByTestId('monthly-recap-total-row')
  await expect(totalRow).toContainText('38.987.000')
  await expect(totalRow).toContainText('11.407.150')
  await expect(totalRow).toContainText('27.579.850')
  await expect(totalRow).toContainText('70,74%')

  // Uji Edit harian: ubah Saldo Cash hari 2 dari 12.000.000 menjadi 12.579.850 -> Selisih menjadi 0
  await page.getByRole('button', { name: 'Edit rekapan 2026-11-02' }).click()
  await page.locator('#recap-saldo-cash').fill('12579850')
  await page.getByRole('button', { name: 'Simpan perubahan' }).click()
  await expect(novRow).toContainText('27.579.850')

  // Uji Hapus harian: hapus 2026-11-02 -> rekap otomatis kembali ke hari 1 saja (Omzet 20.000.000)
  await page.getByRole('button', { name: 'Hapus rekapan 2026-11-02' }).click()
  await page.getByRole('button', { name: 'Ya, hapus' }).click()
  await expect(novRow).toContainText('20.000.000')
  expect(state.dailyRecaps).toHaveLength(1)
})

test('BARISTA tidak bisa membuka menu Rekapan Keuangan via direct URL', async ({ page }) => {
  const state: MockRecapState = { dailyRecaps: [] }
  await setupMockSupabase(page, 'BARISTA', state)

  await page.goto('/rekapan-keuangan')

  await expect(page.getByRole('heading', { name: 'Akses dibatasi' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Rekapan Keuangan' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Tambah Input Harian' })).toHaveCount(0)
  await expect(page.getByTestId('monthly-recap-table')).toHaveCount(0)
})
