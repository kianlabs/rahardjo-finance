import { describe, expect, it } from 'vitest'

import { PAGES, type PageId } from '../../types/navigation'
import { allowedPages, canAccess, defaultPageFor } from './access'

describe('role-based access control', () => {
  const allPageIds = Object.keys(PAGES) as PageId[]
  const mainPages = allPageIds.filter((id) => PAGES[id].section === 'main')
  const operationalPages = allPageIds.filter((id) => PAGES[id].section === 'operational')

  describe('canAccess', () => {
    it('mengizinkan role ADMIN mengakses semua halaman tanpa pengecualian', () => {
      for (const pageId of allPageIds) {
        expect(canAccess('ADMIN', pageId)).toBe(true)
      }
    })

    it('mengizinkan role BARISTA mengakses seluruh modul operasional (warehouse, daily, shift)', () => {
      expect(operationalPages).toEqual(['warehouse', 'daily', 'shift'])
      for (const pageId of operationalPages) {
        expect(canAccess('BARISTA', pageId)).toBe(true)
      }
    })

    it('memblokir role BARISTA dari setiap halaman modul main (dashboard, monthly, budget, finance, expense, hpp, reports, settings)', () => {
      expect(mainPages.length).toBeGreaterThan(0)
      for (const pageId of mainPages) {
        expect(canAccess('BARISTA', pageId)).toBe(false)
      }
    })
  })

  describe('allowedPages', () => {
    it('mengembalikan seluruh daftar halaman untuk ADMIN', () => {
      const pages = allowedPages('ADMIN')
      expect(pages).toEqual(allPageIds)
      expect(pages.length).toBe(allPageIds.length)
    })

    it('hanya mengembalikan modul ber-section operational untuk BARISTA', () => {
      const pages = allowedPages('BARISTA')
      expect(pages).toEqual(operationalPages)
      expect(pages).not.toContain('dashboard')
      expect(pages).not.toContain('settings')
    })
  })

  describe('defaultPageFor', () => {
    it('mengembalikan dashboard sebagai landing page untuk ADMIN', () => {
      expect(defaultPageFor('ADMIN')).toBe('dashboard')
    })

    it('mengembalikan daily sebagai landing page untuk BARISTA', () => {
      expect(defaultPageFor('BARISTA')).toBe('daily')
    })
  })
})
