import { describe, expect, it } from 'vitest'

import { pageIdFromPath } from '../../app/navigation'
import { PAGES, type PageId } from '../../types/navigation'
import { allowedPages, canAccess, defaultPageFor } from './access'

describe('role-based access control', () => {
  const allPageIds = Object.keys(PAGES) as PageId[]
  const mainPages = allPageIds.filter((id) => PAGES[id].section === 'main')
  const baristaAllowedPages: PageId[] = ['dashboard', 'monthly', 'daily', 'shift']

  describe('canAccess', () => {
    it('mengizinkan role ADMIN mengakses semua halaman tanpa pengecualian', () => {
      for (const pageId of allPageIds) {
        expect(canAccess('ADMIN', pageId)).toBe(true)
      }
    })

    it('mengizinkan role BARISTA mengakses modul operasional selain Master Data', () => {
      for (const pageId of baristaAllowedPages) {
        expect(canAccess('BARISTA', pageId)).toBe(true)
      }
    })

    it('memblokir role BARISTA dari Master Data', () => {
      expect(canAccess('BARISTA', 'master')).toBe(false)
      expect(canAccess('ADMIN', 'master')).toBe(true)
    })

    it('memblokir role BARISTA dari menu Gudang dan mengizinkan ADMIN', () => {
      expect(canAccess('BARISTA', 'warehouse')).toBe(false)
      expect(canAccess('ADMIN', 'warehouse')).toBe(true)
    })

    it('memblokir role BARISTA dari menu Pendapatan (Revenue) dan mengizinkan ADMIN', () => {
      expect(canAccess('BARISTA', 'revenue')).toBe(false)
      expect(canAccess('ADMIN', 'revenue')).toBe(true)
    })

    it('memblokir role BARISTA dari menu Belanja Bulanan dan mengizinkan ADMIN', () => {
      expect(canAccess('BARISTA', 'monthlyPurchase')).toBe(false)
      expect(canAccess('ADMIN', 'monthlyPurchase')).toBe(true)
    })

    it('memblokir role BARISTA dari modul keuangan dan pengaturan termasuk /keuangan, /hpp, /laba-rugi, dan /rekapan-keuangan', () => {
      expect(mainPages.length).toBeGreaterThan(0)
      for (const pageId of mainPages) {
        expect(canAccess('BARISTA', pageId)).toBe(false)
      }
      for (const path of ['/keuangan', '/hpp', '/laba-rugi', '/rekapan-keuangan']) {
        const pageId = pageIdFromPath(path)
        expect(pageId).toBeDefined()
        expect(canAccess('BARISTA', pageId!)).toBe(false)
        expect(canAccess('ADMIN', pageId!)).toBe(true)
      }
    })
  })

  describe('allowedPages', () => {
    it('mengembalikan seluruh daftar halaman untuk ADMIN', () => {
      const pages = allowedPages('ADMIN')
      expect(pages).toEqual(allPageIds)
      expect(pages.length).toBe(allPageIds.length)
    })

    it('hanya mengembalikan modul operasional non-master untuk BARISTA', () => {
      const pages = allowedPages('BARISTA')
      expect(pages).toEqual(baristaAllowedPages)
      expect(pages).toContain('dashboard')
      expect(pages).toContain('monthly')
      expect(pages).not.toContain('master')
      expect(pages).not.toContain('warehouse')
      expect(pages).not.toContain('revenue')
      expect(pages).not.toContain('monthlyPurchase')
      expect(pages).not.toContain('settings')
      expect(pages).not.toContain('finance')
    })
  })

  describe('defaultPageFor', () => {
    it('mengembalikan dashboard sebagai landing page untuk ADMIN', () => {
      expect(defaultPageFor('ADMIN')).toBe('dashboard')
    })

    it('mengembalikan beranda operasional sebagai landing page untuk BARISTA', () => {
      expect(defaultPageFor('BARISTA')).toBe('dashboard')
    })
  })
})
