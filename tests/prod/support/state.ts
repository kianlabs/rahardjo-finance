import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { namesFor, type RunNames } from './markers.ts'

export const AUTH_DIR = path.resolve(import.meta.dirname, '../.auth')
export const ADMIN_STATE = path.join(AUTH_DIR, 'admin.json')
export const BARISTA_STATE = path.join(AUTH_DIR, 'barista.json')
export const PIN_STATE = path.join(AUTH_DIR, 'pin.json')
const RUN_FILE = path.join(AUTH_DIR, 'run.json')

/** Per-run secrets and ids. Lives only in the git-ignored tests/prod/.auth directory. */
export interface RunState {
  runId: string
  baristaPin: string
  tmpPin: string
  tmpNextPin: string
  pinAccountPin: string
  pinAccountNewPin: string
  wrongPin: string
}

export function saveRunState(state: RunState): void {
  mkdirSync(AUTH_DIR, { recursive: true })
  writeFileSync(RUN_FILE, JSON.stringify(state), { mode: 0o600 })
}

const PLACEHOLDER: RunState = { runId: 'pending', baristaPin: '', pinAccountPin: '', pinAccountNewPin: '', wrongPin: '', tmpPin: '', tmpNextPin: '' }

export function hasRunState(): boolean {
  return existsSync(RUN_FILE)
}

/** Reads the state written by the global setup. Before it exists (test listing only) a placeholder is returned. */
export function loadRunState(): RunState {
  if (!existsSync(RUN_FILE)) return PLACEHOLDER
  return JSON.parse(readFileSync(RUN_FILE, 'utf8')) as RunState
}

export function runNames(): RunNames {
  return namesFor(loadRunState().runId)
}
