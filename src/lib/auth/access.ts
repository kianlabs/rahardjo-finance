// Frontend guard is for UX only. Real security is RLS.

import { PAGES, type PageId } from '../../types/navigation'

export type UserRole = 'ADMIN' | 'BARISTA'

const ALL_PAGES = Object.keys(PAGES) as PageId[]

export function canAccess(role: UserRole, pageId: PageId): boolean {
  if (role === 'ADMIN') {
    return pageId in PAGES
  }

  if (role === 'BARISTA') {
    return PAGES[pageId]?.section === 'operational'
  }

  return false
}

export function allowedPages(role: UserRole): PageId[] {
  if (role === 'ADMIN') {
    return [...ALL_PAGES]
  }

  if (role === 'BARISTA') {
    return ALL_PAGES.filter((pageId) => PAGES[pageId]?.section === 'operational')
  }

  return []
}

export function defaultPageFor(role: UserRole): PageId {
  if (role === 'BARISTA') {
    return 'dashboard'
  }

  return 'dashboard'
}
