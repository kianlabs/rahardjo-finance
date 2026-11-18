import { loadE2eEnv, type E2eEnv } from './env.ts'

const ACCOUNTS = [
  { username: 'e2eadmin', fullName: 'E2E Admin' },
  { username: 'e2ebarista', fullName: 'E2E Barista' },
  { username: 'e2epin', fullName: 'E2E PIN' },
]

function headers(env: E2eEnv): Record<string, string> {
  return {
    apikey: env.serviceRoleKey,
    Authorization: `Bearer ${env.serviceRoleKey}`,
    'Content-Type': 'application/json',
  }
}

async function call(env: E2eEnv, path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${env.apiUrl}${path}`, { ...init, headers: { ...headers(env), ...init.headers } })
}

// After `supabase db reset` the auth and REST containers restart; wait until both answer.
async function waitForStack(env: E2eEnv): Promise<void> {
  const deadline = Date.now() + 180_000
  while (Date.now() < deadline) {
    try {
      const [auth, rest] = await Promise.all([
        call(env, '/auth/v1/health'),
        call(env, '/rest/v1/categories?select=id&limit=1'),
      ])
      if (auth.ok && rest.ok) return
    } catch {
      // stack still starting
    }
    await new Promise((resolve) => setTimeout(resolve, 3000))
  }
  throw new Error('Supabase lokal tidak siap dalam 3 menit. Cek `docker ps`.')
}

async function assertFreshDatabase(env: E2eEnv): Promise<void> {
  const response = await call(env, '/rest/v1/items?select=id&limit=1')
  if (!response.ok) throw new Error(`Supabase lokal tidak bisa dihubungi (${response.status}).`)
  const rows: unknown = await response.json()
  if (Array.isArray(rows) && rows.length > 0) {
    throw new Error('Database lokal sudah berisi data uji. Jalankan `npm run e2e:reset` sebelum `npm run test:e2e`.')
  }
}

async function createAccount(env: E2eEnv, username: string, fullName: string): Promise<void> {
  const response = await call(env, '/auth/v1/admin/users', {
    method: 'POST',
    body: JSON.stringify({
      email: `${username}@staff.rahardjo.app`,
      password: env.pin,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    }),
  })
  // 422 means the account already exists, which is fine when only the data was reset.
  if (!response.ok && response.status !== 422) throw new Error(`Gagal membuat akun ${username}: ${response.status}`)
}

async function promoteAdmin(env: E2eEnv): Promise<void> {
  const response = await call(env, '/rest/v1/rpc/bootstrap_initial_admin', {
    method: 'POST',
    body: JSON.stringify({ p_email: 'e2eadmin@staff.rahardjo.app' }),
  })
  // Already bootstrapped from a previous run is acceptable.
  if (!response.ok && !(await response.text()).includes('ADMIN sudah terkonfigurasi')) {
    throw new Error(`Gagal menjadikan e2eadmin ADMIN: ${response.status}`)
  }
}

async function seedCategories(env: E2eEnv): Promise<void> {
  const response = await call(env, '/rest/v1/categories?on_conflict=name', {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates' },
    body: JSON.stringify([{ name: 'Biji Kopi' }, { name: 'Dairy' }]),
  })
  if (!response.ok) throw new Error(`Gagal mengisi kategori awal: ${response.status}`)
}

export default async function globalSetup(): Promise<void> {
  const env = loadE2eEnv()
  await waitForStack(env)
  await assertFreshDatabase(env)
  for (const account of ACCOUNTS) await createAccount(env, account.username, account.fullName)
  await promoteAdmin(env)
  await seedCategories(env)
}
