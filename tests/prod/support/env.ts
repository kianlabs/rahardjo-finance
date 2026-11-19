export interface ProdEnv {
  baseUrl: string
  adminUser: string
  adminPin: string
}

const REMOTE_HOST = 'rahardjo-finance.pages.dev'
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])
const SETUP_HINT =
  'Set PROD_BASE_URL, PROD_ADMIN_PIN dan (opsional) PROD_ADMIN_USER sebelum menjalankan `npm run test:prod`.'

function requireVariable(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`Variabel lingkungan ${name} belum diisi. ${SETUP_HINT}`)
  return value
}

/** Parses the base URL and refuses every host except the production Pages site and loopback. */
export function parseBaseUrl(raw: string): string {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error('PROD_BASE_URL bukan URL yang valid.')
  }
  const isLocal = LOCAL_HOSTS.has(url.hostname)
  if (!isLocal && url.hostname !== REMOTE_HOST) {
    throw new Error(`PROD_BASE_URL ditolak: host ${url.hostname} tidak diizinkan (hanya ${REMOTE_HOST}, localhost, 127.0.0.1).`)
  }
  if (!isLocal && url.protocol !== 'https:') throw new Error('PROD_BASE_URL untuk situs produksi harus memakai https.')
  if (url.username || url.password) throw new Error('PROD_BASE_URL tidak boleh memuat kredensial.')
  return url.origin
}

/** Reads the run-time credentials. Fails fast with a clear message when anything is missing or unsafe. */
export function loadProdEnv(): ProdEnv {
  const baseUrl = parseBaseUrl(requireVariable('PROD_BASE_URL'))
  const adminUser = process.env.PROD_ADMIN_USER?.trim() || 'admin'
  const adminPin = requireVariable('PROD_ADMIN_PIN')
  if (!/^\d{6}$/.test(adminPin)) throw new Error('PROD_ADMIN_PIN harus 6 digit angka.')
  return { baseUrl, adminUser, adminPin }
}

/** True for loopback URLs, where the local dry-run proxy uses a self-signed certificate. */
export function isLocalUrl(url: string): boolean {
  return LOCAL_HOSTS.has(new URL(url).hostname)
}
