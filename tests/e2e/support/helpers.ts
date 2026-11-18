import { expect, type Page } from '@playwright/test'

export const ADMIN_STATE = 'tests/e2e/.auth/admin.json'
export const BARISTA_STATE = 'tests/e2e/.auth/barista.json'
export const PIN_STATE = 'tests/e2e/.auth/pin.json'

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
