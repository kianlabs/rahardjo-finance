// Writes .env.e2e.local (git-ignored) from the running LOCAL Supabase stack. Never touches a remote project.
import { execFileSync } from 'node:child_process'
import { randomInt } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import path from 'node:path'

const SUPABASE_CLI = 'supabase@3.2.0'
const target = path.resolve(import.meta.dirname, '../../../.env.e2e.local')

const output = execFileSync('npx', ['-y', SUPABASE_CLI, 'status', '-o', 'env'], { encoding: 'utf8' })
const values = Object.fromEntries(
  output
    .split('\n')
    .map((line) => line.match(/^([A-Z_]+)="?([^"]*)"?$/))
    .filter(Boolean)
    .map((match) => [match[1], match[2]]),
)

const { API_URL, ANON_KEY, SERVICE_ROLE_KEY } = values
if (!API_URL || !ANON_KEY || !SERVICE_ROLE_KEY) {
  throw new Error('Supabase lokal belum menyala. Jalankan `npx supabase@3.2.0 start` dulu.')
}
if (!['127.0.0.1', 'localhost'].includes(new URL(API_URL).hostname)) {
  throw new Error('API_URL bukan alamat lokal; menolak menulis konfigurasi E2E.')
}

writeFileSync(
  target,
  `E2E_API_URL=${API_URL}\nE2E_ANON_KEY=${ANON_KEY}\nE2E_SERVICE_ROLE_KEY=${SERVICE_ROLE_KEY}\nE2E_PIN=${randomInt(100000, 1000000)}\n`,
  { mode: 0o600 },
)
console.log('.env.e2e.local ditulis (isinya tidak ditampilkan).')
