import type { Locator, Page } from '@playwright/test'

/**
 * Shift form for one item. Tablet and phone render cards (labels without the item name);
 * wide screens render a table whose inputs are labelled "<field> <item>".
 */
export function shiftField(page: Page, itemName: string, label: string): Locator {
  const card = page.locator('article').filter({ has: page.getByRole('heading', { name: itemName }) })
  return card.getByLabel(label, { exact: true }).or(page.getByLabel(`${label} ${itemName}`))
}

/** Card or table row that shows one item, for reading its computed closing stock. */
export function shiftItem(page: Page, itemName: string): Locator {
  return page.locator('article, tr').filter({ hasText: itemName })
}
