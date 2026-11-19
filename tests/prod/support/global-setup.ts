import { chromium, type Browser, type FullConfig } from '@playwright/test'
import { contextOptions } from './context.ts'
import { ensureAccount } from './ensureAccount.ts'
import { loadProdEnv } from './env.ts'
import { login } from './login.ts'
import { BARISTA_USERNAME, MARKER, PIN_USERNAME } from './markers.ts'
import { generatePin } from './pins.ts'
import { ADMIN_STATE, BARISTA_STATE, PIN_STATE, hasRunState, loadRunState, saveRunState, type RunState } from './state.ts'

function newRunState(): RunState {
  const baristaPin = generatePin()
  const used: string[] = [baristaPin]
  const next = (): string => {
    const pin = generatePin(used)
    used.push(pin)
    return pin
  }
  return {
    runId: Date.now().toString(36),
    baristaPin,
    pinAccountPin: next(),
    pinAccountNewPin: next(),
    wrongPin: next(),
    tmpPin: next(),
    tmpNextPin: next(),
  }
}

async function saveSession(browser: Browser, baseURL: string, username: string, pin: string, file: string): Promise<void> {
  const context = await browser.newContext(contextOptions(baseURL))
  try {
    await login(await context.newPage(), username, pin)
    await context.storageState({ path: file })
  } finally {
    await context.close()
  }
}

export default async function globalSetup(config: FullConfig): Promise<void> {
  const env = loadProdEnv()
  const baseURL = config.projects[0]?.use.baseURL ?? env.baseUrl
  // PROD_REUSE_RUN=1 keeps the names and PINs of the previous run, to re-run one project against its own data.
  const reuse = process.env.PROD_REUSE_RUN === '1' && hasRunState()
  const state = reuse ? loadRunState() : newRunState()
  saveRunState(state)
  const browser = await chromium.launch()
  try {
    await saveSession(browser, baseURL, env.adminUser, env.adminPin, ADMIN_STATE)
    const context = await browser.newContext(contextOptions(baseURL, ADMIN_STATE))
    const page = await context.newPage()
    await ensureAccount(page, { username: BARISTA_USERNAME, fullName: `${MARKER} Barista`, role: 'Barista', pin: state.baristaPin })
    await ensureAccount(page, { username: PIN_USERNAME, fullName: `${MARKER} PIN`, role: 'Barista', pin: state.pinAccountPin })
    await context.close()
    await saveSession(browser, baseURL, BARISTA_USERNAME, state.baristaPin, BARISTA_STATE)
    await saveSession(browser, baseURL, PIN_USERNAME, state.pinAccountPin, PIN_STATE)
  } finally {
    await browser.close()
  }
}
