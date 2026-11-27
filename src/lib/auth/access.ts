// Frontend guard is for UX only. Real security is RLS.

import { PAGES, type PageId } from '../../types/navigation'

export type UserRole = 'ADMIN' | 'BARISTA'

const ALL_PAGES = Object.keys(PAGES) as PageId[]
const BARISTA_DENIED_PAGES: ReadonlySet<PageId> = new Set(['master', 'warehouse'])

export function canAccess(role: UserRole, pageId: PageId): boolean {
  if (role === 'ADMIN') {
    return pageId in PAGES
  }

  if (role === 'BARISTA') {
    return PAGES[pageId]?.section === 'operational' && !BARISTA_DENIED_PAGES.has(pageId)
  }

  return false
}

export function allowedPages(role: UserRole): PageId[] {
  if (role === 'ADMIN') {
    return [...ALL_PAGES]
  }

  if (role === 'BARISTA') {
    return ALL_PAGES.filter((pageId) => canAccess('BARISTA', pageId))
  }

  return []
}

export function defaultPageFor(role: UserRole): PageId {
  if (role === 'BARISTA') {
    return 'dashboard'
  }

  return 'dashboard'
}
