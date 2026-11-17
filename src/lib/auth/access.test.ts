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

    it('mengizinkan role BARISTA mengakses modul operasional Notion', () => {
      expect(operationalPages).toEqual(['dashboard', 'master', 'monthly', 'warehouse', 'daily', 'shift'])
      for (const pageId of operationalPages) {
        expect(canAccess('BARISTA', pageId)).toBe(true)
      }
    })

    it('memblokir role BARISTA dari modul keuangan dan pengaturan', () => {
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
      expect(pages).toContain('dashboard')
      expect(pages).toContain('master')
      expect(pages).toContain('monthly')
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
