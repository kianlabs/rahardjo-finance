import { expect, type Locator, type Page } from '@playwright/test'

/** Opens a page and waits until its heading and first data load have settled. */
export async function openPage(page: Page, path: string): Promise<void> {
  await page.goto(path)
  await expect(page.locator('h1')).toBeVisible()
  await page.waitForLoadState('networkidle')
}

/** Picks an option from a Radix Select by its trigger selector and the option's visible text. */
export async function selectOption(page: Page, trigger: string, option: string | RegExp): Promise<void> {
  await page.locator(trigger).click()
  await page.getByRole('option', { name: option }).first().click()
}

/** Text of the main landmark once data has loaded; used to assert what a role can or cannot see. */
export async function mainText(page: Page): Promise<string> {
  await page.waitForLoadState('networkidle')
  return page.locator('main').innerText()
}

export function dialogSave(page: Page): Locator {
  return page.getByRole('dialog').getByRole('button', { name: /^Simpan/ })
}

export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Row whose text contains `text` literally (names carry regex-special characters such as "-"). */
export function rowWith(page: Page, text: string): Locator {
  return page.getByRole('row', { name: new RegExp(escapeRegExp(text)) })
}

/** Fills a PIN field. Playwright's failure log echoes the value, so errors are replaced with a neutral one. */
export async function fillSecret(page: Page, selector: string, value: string): Promise<void> {
  try {
    await page.fill(selector, value, { timeout: 15_000 })
  } catch {
    throw new Error(`Gagal mengisi kolom ${selector} (nilai disembunyikan).`)
  }
}
