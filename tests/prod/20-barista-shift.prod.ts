import { expect, test, type Locator, type Page } from '@playwright/test'
import { mainText, openPage } from './support/helpers.ts'
import { shiftField, shiftItem, shiftOpening } from './support/shift.ts'
import { BARISTA_STATE, runNames } from './support/state.ts'

test.describe.configure({ mode: 'serial' })
test.use({ storageState: BARISTA_STATE })

const names = runNames()
const field = (page: Page, label: string): Locator => shiftField(page, names.itemCoffee, label)

test.describe('Barista di tablet: laporan shift 1', () => {
  test('navigasi bawah dan mode sentuh aktif', async ({ page }) => {
    await openPage(page, '/')
    await expect(page.getByRole('navigation', { name: 'Navigasi cepat' })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-density', 'touch')
  })

  test('mulai draf shift 1 memuat item kopi', async ({ page }) => {
    await openPage(page, '/shift')
    const start = page.getByRole('button', { name: 'Mulai buat draf shift' })
    // Jaringan production lebih lambat: tunggu status laporan dimuat (tombol mulai ATAU stok awal), bukan cek sesaat.
    await expect(start.or(shiftOpening(page, names.itemCoffee).first())).toBeVisible()
    // Tombol Mulai sempat hilang saat status shift yang baru dipilih dimuat; tunggu jaringan tenang sebelum memutuskan.
    await page.waitForLoadState('networkidle')
    if (await start.isVisible()) await start.click()
    await expect(page.getByText(names.itemCoffee).first()).toBeVisible()
  })

  test('isi stok: stok akhir dihitung, rusak tanpa alasan ditolak, lalu simpan draf', async ({ page }) => {
    await openPage(page, '/shift')
    await expect(shiftOpening(page, names.itemCoffee).first()).toBeVisible()
    await expect(page.getByLabel('Stok awal')).toHaveCount(0)
    await field(page, 'Masuk 1').fill('1000')
    await field(page, 'Terjual').fill('200')
    await field(page, 'Kalibrasi').fill('20')
    await field(page, 'Rusak/Kedaluwarsa').fill('10')
    await expect(shiftItem(page, names.itemCoffee).first()).toContainText('770')
    await page.getByRole('button', { name: 'Simpan draf' }).click()
    await expect(page.getByText(/Alasan wajib diisi/).first()).toBeVisible()
    await page.locator('[aria-label="Alasan rusak atau kedaluwarsa"]').first().click()
    await page.getByRole('option', { name: 'Tumpah saat racik' }).click()
    await page.getByLabel('Catatan operasional shift').fill(`${names.suffix} catatan shift`)
    await page.getByRole('button', { name: 'Simpan draf' }).click()
    await expect(page.getByText(/tersimpan|disimpan/i).first()).toBeVisible()
  })

  test('stok akhir minus memunculkan peringatan teks', async ({ page }) => {
    await openPage(page, '/shift')
    await field(page, 'Terjual').fill('5000')
    await expect(page.getByText(/minus/i).first()).toBeVisible()
    await field(page, 'Terjual').fill('200')
  })

  test('setoran omzet total 1.500.000, lalu kirim laporan lewat dialog konfirmasi', async ({ page }) => {
    await openPage(page, '/shift')
    await page.getByRole('radio', { name: /Total/ }).click()
    await page.fill('#direct-omzet', '1500000')
    await page.getByRole('button', { name: /Simpan setoran omzet/ }).click()
    await expect(page.getByText(/Perbarui setoran omzet/).first()).toBeVisible()
    await page.getByRole('button', { name: 'Simpan draf' }).click()
    await expect(page.getByText(/tersimpan|disimpan/i).first()).toBeVisible()
    await page.getByRole('button', { name: /Periksa & kirim laporan/ }).click()
    await expect(page.getByRole('alertdialog')).toContainText('Kirim laporan shift?')
    await page.getByRole('button', { name: 'Ya, kirim laporan' }).click()
    await expect(page.getByText(/Laporan sudah dikirim|Mode hanya baca/i).first()).toBeVisible()
  })

  test('laporan terkirim tidak bisa diubah barista', async ({ page }) => {
    await openPage(page, '/shift')
    await expect(field(page, 'Terjual')).toBeDisabled()
    await expect(page.getByText('Koreksi laporan terkirim')).toHaveCount(0)
  })
})

test.describe('Barista di tablet: stok awal shift 2', () => {
  test('draf shift 2 dibuka dengan stok awal = stok akhir shift 1', async ({ page }) => {
    await openPage(page, '/shift')
    await page.getByRole('button', { name: /Shift 2/ }).click()
    // Draf Shift 2 belum ada pada titik ini. Menunggu tombol Mulai menghindari membaca sisa tabel Shift 1 yang masih tampil.
    const start = page.getByRole('button', { name: 'Mulai buat draf shift' })
    await expect(start).toBeVisible()
    await start.click()
    await expect(shiftOpening(page, names.itemCoffee).first()).toHaveText('770')
    await expect(page.getByLabel('Stok awal')).toHaveCount(0)
  })
})
test.describe('Barista: pembatasan akses keuangan', () => {
  test('URL keuangan menampilkan Akses dibatasi tanpa angka Rupiah dan URL tidak dikenal ke Beranda', async ({ page }) => {
    const restrictedPaths = [
      '/laba-rugi',
      '/budget',
      '/pengaturan',
      '/pembelian',
      '/pengeluaran',
      '/hpp',
      '/laporan',
      '/pengguna',
      '/rekapan-keuangan',
      '/pendapatan',
      '/belanja-bulanan',
    ]
    for (const path of restrictedPaths) {
      await page.goto(path)
      await expect(page.getByRole('heading', { name: 'Akses dibatasi' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Kembali ke Beranda' })).toBeVisible()
      expect(await mainText(page), `${path}: Rupiah terlihat oleh barista`).not.toMatch(/Rp/)
    }

    await page.goto('/tidak-ada')
    await expect(page.getByText('Shift hari ini').first()).toBeVisible()
    await expect(page.locator('h1')).toHaveText('Beranda')
    expect(await mainText(page), '/tidak-ada: Rupiah terlihat oleh barista').not.toMatch(/Rp/)
  })

  test('menu samping tidak memuat halaman keuangan', async ({ page }) => {
    await openPage(page, '/')
    for (const label of ['Laba Rugi', 'Budget', 'Pembelian', 'Pengeluaran', 'Pengguna', 'Pengaturan', 'Laporan Keuangan']) {
      await expect(page.getByRole('link', { name: label, exact: true })).toHaveCount(0)
    }
  })

  test('laporan harian, rekap bulanan dan gudang tidak menampilkan Rupiah atau omzet', async ({ page }) => {
    for (const path of ['/harian', '/bulanan', '/gudang']) {
      await openPage(page, path)
      const text = await mainText(page)
      expect(text, `${path}: Rupiah terlihat oleh barista`).not.toMatch(/\bRp\s?\d|1\.500\.000/)
    }
  })
})
