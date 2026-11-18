import { existsSync } from 'node:fs'
import path from 'node:path'

export interface E2eEnv {
  apiUrl: string
  anonKey: string
  serviceRoleKey: string
  /** 6-digit PIN of the throw-away E2E accounts; random per `npm run e2e:env`. */
  pin: string
}

const ENV_FILE = path.resolve(import.meta.dirname, '../../../.env.e2e.local')
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost'])

/**
 * Reads the local-only Supabase settings written by `npm run e2e:env`.
 * Refuses anything that is not a loopback address so tests can never write to a remote database.
 */
export function loadE2eEnv(): E2eEnv {
  if (!existsSync(ENV_FILE)) {
    throw new Error('File .env.e2e.local belum ada. Jalankan `npm run e2e:env` (Supabase lokal harus sudah menyala).')
  }
  process.loadEnvFile(ENV_FILE)

  const apiUrl = process.env.E2E_API_URL
  const anonKey = process.env.E2E_ANON_KEY
  const serviceRoleKey = process.env.E2E_SERVICE_ROLE_KEY
  const pin = process.env.E2E_PIN
  if (!apiUrl || !anonKey || !serviceRoleKey || !pin) {
    throw new Error('.env.e2e.local tidak lengkap. Jalankan ulang `npm run e2e:env`.')
  }
  if (!LOCAL_HOSTS.has(new URL(apiUrl).hostname)) {
    throw new Error(`E2E hanya boleh memakai Supabase lokal, bukan ${new URL(apiUrl).hostname}.`)
  }
  return { apiUrl, anonKey, serviceRoleKey, pin }
}

export const APP_PORT = 5180
export const PROXY_PORT = 54331
