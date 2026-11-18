// Pure rules for the admin-accounts Edge Function. No Deno or network imports,
// so Node/vitest can import this file directly.

export const STAFF_EMAIL_DOMAIN = 'staff.rahardjo.app'

export type AccountRole = 'ADMIN' | 'BARISTA'

export interface Account {
  id: string
  username: string
  fullName: string
  role: AccountRole
  isActive: boolean
  createdAt: string
  lastSignInAt: string | null
}

export interface AuthUserLike {
  id: string
  email?: string | null
  created_at: string
  last_sign_in_at?: string | null
}

export interface ProfileRow {
  id: string
  full_name: string
  role: string
  is_active: boolean
}

export interface RuleError {
  status: number
  code: string
  message: string
}

export type ParsedRequest =
  | { action: 'list' }
  | { action: 'create'; username: string; fullName: string; role: AccountRole; pin: string }
  | { action: 'reset_pin'; userId: string; pin: string }
  | { action: 'set_active'; userId: string; isActive: boolean }

export type ParseResult = { ok: true; request: ParsedRequest } | { ok: false; error: RuleError }

const USERNAME_PATTERN = /^[a-z0-9._-]+$/
const PIN_PATTERN = /^\d{6}$/
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EXTRA_WEAK_PINS = new Set(['123123', '112233'])

export const INVALID_REQUEST: RuleError = {
  status: 400,
  code: 'invalid_request',
  message: 'Permintaan tidak valid.',
}
export const NOT_FOUND: RuleError = { status: 404, code: 'not_found', message: 'Akun tidak ditemukan.' }

function validation(message: string): RuleError {
  return { status: 422, code: 'validation', message }
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase()
}

export function staffEmail(username: string): string {
  return `${username}@${STAFF_EMAIL_DOMAIN}`
}

export function isStaffEmail(email: string | null | undefined): email is string {
  if (typeof email !== 'string') return false
  const suffix = `@${STAFF_EMAIL_DOMAIN}`
  return email.toLowerCase().endsWith(suffix) && email.length > suffix.length
}

export function usernameFromEmail(email: string | null | undefined): string | null {
  if (!isStaffEmail(email)) return null
  return email.slice(0, email.length - STAFF_EMAIL_DOMAIN.length - 1).toLowerCase()
}

/** Expects an already normalized username. */
export function validateUsername(username: string): RuleError | null {
  if (username.length < 3 || username.length > 32) {
    return validation('Username harus 3–32 karakter.')
  }
  if (!USERNAME_PATTERN.test(username)) {
    return validation('Username hanya boleh huruf kecil, angka, titik, garis bawah, atau tanda hubung.')
  }
  return null
}

/** Expects an already trimmed name. */
export function validateFullName(fullName: string): RuleError | null {
  if (fullName.length < 1 || fullName.length > 100) {
    return validation('Nama lengkap harus 1–100 karakter.')
  }
  return null
}

export function isAccountRole(value: unknown): value is AccountRole {
  return value === 'ADMIN' || value === 'BARISTA'
}

export function validateRole(role: string): RuleError | null {
  return isAccountRole(role) ? null : validation('Peran harus ADMIN atau BARISTA.')
}

function isSequential(pin: string, step: 1 | -1): boolean {
  for (let i = 1; i < pin.length; i++) {
    if (Number(pin[i]) - Number(pin[i - 1]) !== step) return false
  }
  return true
}

export function isWeakPin(pin: string): boolean {
  if (/^(\d)\1*$/.test(pin)) return true
  if (isSequential(pin, 1) || isSequential(pin, -1)) return true
  return EXTRA_WEAK_PINS.has(pin)
}

export function validatePin(pin: string): RuleError | null {
  if (!PIN_PATTERN.test(pin)) return validation('PIN harus tepat 6 digit angka.')
  if (isWeakPin(pin)) return { status: 422, code: 'weak_pin', message: 'PIN terlalu mudah ditebak' }
  return null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Narrows an untyped PostgREST row to a profiles row. */
export function isProfileRow(value: unknown): value is ProfileRow {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.full_name === 'string' &&
    typeof value.role === 'string' &&
    typeof value.is_active === 'boolean'
  )
}

function fail(error: RuleError): ParseResult {
  return { ok: false, error }
}

function parseCreate(body: Record<string, unknown>): ParseResult {
  const { username, fullName, role, pin } = body
  if (typeof username !== 'string' || typeof fullName !== 'string') return fail(INVALID_REQUEST)
  if (typeof role !== 'string' || typeof pin !== 'string') return fail(INVALID_REQUEST)
  const normalized = normalizeUsername(username)
  const name = fullName.trim()
  const error =
    validateUsername(normalized) ?? validateFullName(name) ?? validateRole(role) ?? validatePin(pin)
  if (error) return fail(error)
  return {
    ok: true,
    request: { action: 'create', username: normalized, fullName: name, role: role as AccountRole, pin },
  }
}

function parseUserId(value: unknown): { userId: string } | RuleError {
  if (typeof value !== 'string') return INVALID_REQUEST
  if (!UUID_PATTERN.test(value)) return NOT_FOUND
  return { userId: value.toLowerCase() }
}

function parseResetPin(body: Record<string, unknown>): ParseResult {
  if (typeof body.pin !== 'string') return fail(INVALID_REQUEST)
  const id = parseUserId(body.userId)
  if (!('userId' in id)) return fail(id)
  const error = validatePin(body.pin)
  if (error) return fail(error)
  return { ok: true, request: { action: 'reset_pin', userId: id.userId, pin: body.pin } }
}

function parseSetActive(body: Record<string, unknown>): ParseResult {
  if (typeof body.isActive !== 'boolean') return fail(INVALID_REQUEST)
  const id = parseUserId(body.userId)
  if (!('userId' in id)) return fail(id)
  return { ok: true, request: { action: 'set_active', userId: id.userId, isActive: body.isActive } }
}

export function parseRequest(body: unknown): ParseResult {
  if (!isRecord(body)) return fail(INVALID_REQUEST)
  switch (body.action) {
    case 'list':
      return { ok: true, request: { action: 'list' } }
    case 'create':
      return parseCreate(body)
    case 'reset_pin':
      return parseResetPin(body)
    case 'set_active':
      return parseSetActive(body)
    default:
      return fail(INVALID_REQUEST)
  }
}

/** Returns null when the user is not a staff account or the profile is unusable. */
export function toAccount(user: AuthUserLike, profile: ProfileRow): Account | null {
  const username = usernameFromEmail(user.email)
  if (username === null || profile.id !== user.id || !isAccountRole(profile.role)) return null
  return {
    id: user.id,
    username,
    fullName: profile.full_name,
    role: profile.role,
    isActive: profile.is_active,
    createdAt: user.created_at,
    lastSignInAt: user.last_sign_in_at ?? null,
  }
}

export function sortAccounts(accounts: readonly Account[]): Account[] {
  return [...accounts].sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1
    const byName = a.fullName.localeCompare(b.fullName, 'id-ID', { sensitivity: 'base' })
    return byName !== 0 ? byName : a.username.localeCompare(b.username, 'id-ID')
  })
}
