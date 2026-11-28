import { expect, test } from '@playwright/test'

import { ADMIN_STATE, BARISTA_STATE, mainText, openPage } from './support/helpers.ts'

test.describe.configure({ mode: 'serial' })

test.describe('Barista di tablet', () => {
  test.use({ storageState: BARISTA_STATE, hasTouch: true, isMobile: true, viewport: { width: 820, height: 1180 } })

  test('navigasi bawah dan mode sentuh aktif', async ({ page }) => {
    await openPage(page, '/')
    await expect(page.getByRole('navigation', { name: 'Navigasi cepat' })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-density', 'touch')
  })

  test('mulai draf shift 1', async ({ page }) => {
    await openPage(page, '/shift')
    await page.getByRole('button', { name: 'Mulai buat draf shift' }).click()
    await expect(page.getByText('Biji Espresso').first()).toBeVisible()
  })

  test('isi laporan, simpan draf, isi omzet, lalu kirim', async ({ page }) => {
    await openPage(page, '/shift')

    await test.step('stok awal otomatis dan tidak bisa diedit', async () => {
      await expect(page.getByTestId('opening-qty').first()).toBeVisible()
      await expect(page.getByLabel('Stok awal')).toHaveCount(0)
      await expect(page.getByText('Otomatis dari stok bar').first()).toBeVisible()
    })
    await test.step('isi stok dan stok akhir dihitung', async () => {
      await page.getByLabel('Masuk 1').first().fill('1000')
      await page.getByLabel('Terjual').first().fill('200')
      await page.getByLabel('Kalibrasi').first().fill('20')
      await page.getByLabel('Rusak/Kedaluwarsa').first().fill('10')
      await expect(page.getByText('770').first()).toBeVisible()
    })

    await test.step('rusak tanpa alasan ditolak', async () => {
      await page.getByRole('button', { name: 'Simpan draf' }).click()
      await expect(page.getByText(/Alasan wajib diisi/).first()).toBeVisible()
    })

    await test.step('pilih alasan lalu simpan draf', async () => {
      await page.locator('[aria-label="Alasan rusak atau kedaluwarsa"]').first().click()
      await page.getByRole('option', { name: 'Tumpah saat racik' }).click()
      await page.getByRole('button', { name: 'Simpan draf' }).click()
      await expect(page.getByText(/tersimpan|disimpan/i).first()).toBeVisible()
    })

    await test.step('stok akhir minus memunculkan peringatan teks', async () => {
      await page.getByLabel('Terjual').first().fill('5000')
      await expect(page.getByText(/minus/i).first()).toBeVisible()
      await page.getByLabel('Terjual').first().fill('200')
    })

    await test.step('simpan setoran omzet total 1.500.000', async () => {
      await page.getByRole('radio', { name: /Total/ }).click()
      await page.fill('#direct-omzet', '1500000')
      await page.getByRole('button', { name: /Simpan setoran omzet/ }).click()
      await expect(page.getByText(/Perbarui setoran omzet/).first()).toBeVisible()
    })

    await test.step('kirim laporan lewat dialog konfirmasi', async () => {
      await page.getByRole('button', { name: 'Simpan draf' }).click()
      await expect(page.getByText(/tersimpan|disimpan/i).first()).toBeVisible()
      await page.getByRole('button', { name: /Periksa & kirim laporan/ }).click()
      await expect(page.getByRole('alertdialog')).toContainText('Kirim laporan shift?')
      await page.getByRole('button', { name: 'Ya, kirim laporan' }).click()
      await expect(page.getByText(/Laporan sudah dikirim|Mode hanya baca/i).first()).toBeVisible()
    })
  })

  test('draf shift 2 dibuka dengan stok awal = stok akhir shift 1 (770)', async ({ page }) => {
    await openPage(page, '/shift')
    await page.getByRole('button', { name: /Shift 2/ }).click()
    await page.getByRole('button', { name: 'Mulai buat draf shift' }).click()
    const card = page.locator('article').filter({ has: page.getByRole('heading', { name: 'Biji Espresso' }) })
    await expect(card.getByTestId('opening-qty')).toHaveText('770')
    await expect(page.getByLabel('Stok awal')).toHaveCount(0)
  })
  test('URL keuangan menampilkan Akses dibatasi tanpa angka Rupiah dan URL tidak dikenal ke Beranda', async ({ page }) => {
    for (const path of ['/laba-rugi', '/budget', '/pengaturan']) {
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

  test('laporan harian tidak menampilkan omzet ke barista', async ({ page }) => {
    await openPage(page, '/harian')
    expect(await mainText(page)).not.toMatch(/1\.500\.000|Rp\s?\d/)
  })
})

test.describe('Hasil shift terlihat oleh ADMIN', () => {
  test.use({ storageState: ADMIN_STATE })

  test('laporan harian: terjual 200, kalibrasi 20, omzet 1.500.000', async ({ page }) => {
    await openPage(page, '/harian')
    await expect(page.locator('main')).toContainText('1.500.000')
    await expect(page.getByRole('row', { name: /Biji Espresso/ })).toContainText('200')
  })

  test('rekap bulanan memuat pemakaian', async ({ page }) => {
    await openPage(page, '/bulanan')
    await expect(page.getByRole('row', { name: /Biji Espresso/ })).toContainText('200')
  })

  test('beranda: pendapatan 1.500.000 dan shift 1 dari 2', async ({ page }) => {
    await openPage(page, '/')
    await expect(page.locator('main')).toContainText('1.500.000')
    await expect(page.getByText('1 / 2')).toBeVisible()
  })

  test('laba rugi dan HPP memuat tanpa error', async ({ page }) => {
    await openPage(page, '/laba-rugi')
    await expect(page.locator('main')).toContainText('1.500.000')
    await expect(page.locator('main')).toContainText('34.500')
    await expect(page.locator('main')).toContainText('1.465.500')
    await openPage(page, '/hpp')
    await expect(page.locator('h1')).toContainText('HPP')
    await expect(page.getByRole('alert').filter({ hasText: /Gagal/ })).toHaveCount(0)
  })

  test('halaman Stok Gudang menampilkan stok gudang setelah shift terkirim', async ({ page }) => {
    await openPage(page, '/gudang')
    await expect(page.locator('h1')).toHaveText('Stok Gudang')
    await expect(page.getByRole('row', { name: /Biji Espresso/ })).toContainText('4.000')
  })
})
