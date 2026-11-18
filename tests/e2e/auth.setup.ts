import { expect, test as setup } from '@playwright/test'

import { loadE2eEnv } from './support/env.ts'
import { ADMIN_STATE, BARISTA_STATE, PIN_STATE } from './support/helpers.ts'

const SESSIONS = [
  { username: 'e2eadmin', file: ADMIN_STATE },
  { username: 'e2ebarista', file: BARISTA_STATE },
  { username: 'e2epin', file: PIN_STATE },
]

const { pin } = loadE2eEnv()

for (const { username, file } of SESSIONS) {
  setup(`login ${username}`, async ({ page }) => {
    await page.goto('/')
    await page.fill('#username', username)
    await page.fill('#pin', pin)
    await page.click('button[type=submit]')
    await expect(page.locator('main')).toBeVisible()
    await page.context().storageState({ path: file })
  })
}
