import type { AuthError, SupabaseClient, User } from 'npm:@supabase/supabase-js@2.119.0'

import {
  isProfileRow,
  isStaffEmail,
  NOT_FOUND,
  sortAccounts,
  staffEmail,
  toAccount,
  type Account,
  type ParsedRequest,
  type ProfileRow,
  type RuleError,
} from './rules.ts'

export interface Clients {
  /** service_role: auth admin APIs and profile reads only. */
  admin: SupabaseClient
  /** Carries the caller's JWT: every profiles UPDATE goes through RLS + trigger. */
  caller: SupabaseClient
  callerId: string
}

export class ActionError extends Error {
  constructor(readonly ruleError: RuleError) {
    super(ruleError.code)
  }
}

export const INTERNAL: RuleError = {
  status: 500,
  code: 'internal',
  message: 'Terjadi kesalahan pada server. Silakan coba lagi.',
}
const USERNAME_TAKEN: RuleError = { status: 409, code: 'username_taken', message: 'Username sudah dipakai.' }
const SELF_ACTION: RuleError = {
  status: 409,
  code: 'self_action',
  message: 'Anda tidak dapat mengubah status akun Anda sendiri.',
}
const LAST_ADMIN: RuleError = {
  status: 409,
  code: 'last_admin',
  message: 'ADMIN aktif terakhir tidak dapat dinonaktifkan.',
}

const PER_PAGE = 1000
const MAX_PAGES = 100
const PROFILE_CHUNK = 100
const PROFILE_COLUMNS = 'id, full_name, role, is_active'
const BAN_FOREVER = '876000h'

async function listAllUsers(admin: SupabaseClient): Promise<User[]> {
  const users: User[] = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: PER_PAGE })
    if (error) throw new ActionError(INTERNAL)
    users.push(...data.users)
    if (data.users.length < PER_PAGE || !data.nextPage) return users
  }
  throw new ActionError(INTERNAL)
}

async function fetchProfiles(admin: SupabaseClient, ids: string[]): Promise<Map<string, ProfileRow>> {
  const chunks: string[][] = []
  for (let i = 0; i < ids.length; i += PROFILE_CHUNK) chunks.push(ids.slice(i, i + PROFILE_CHUNK))
  const results = await Promise.all(
    chunks.map((chunk) => admin.from('profiles').select(PROFILE_COLUMNS).in('id', chunk)),
  )
  const profiles = new Map<string, ProfileRow>()
  for (const { data, error } of results) {
    if (error) throw new ActionError(INTERNAL)
    for (const row of (data ?? []) as unknown[]) if (isProfileRow(row)) profiles.set(row.id, row)
  }
  return profiles
}

async function getProfile(admin: SupabaseClient, id: string): Promise<ProfileRow | null> {
  const { data, error } = await admin.from('profiles').select(PROFILE_COLUMNS).eq('id', id).maybeSingle()
  if (error) throw new ActionError(INTERNAL)
  const row: unknown = data
  return isProfileRow(row) ? row : null
}

/** Returns null when RLS/trigger rejected the update or no row matched. */
async function updateProfileAsCaller(
  caller: SupabaseClient,
  id: string,
  patch: Partial<Pick<ProfileRow, 'role' | 'is_active'>>,
): Promise<ProfileRow | null> {
  const { data, error } = await caller.from('profiles').update(patch).eq('id', id).select(PROFILE_COLUMNS).maybeSingle()
  const row: unknown = data
  return !error && isProfileRow(row) ? row : null
}

async function getStaffUser(admin: SupabaseClient, id: string): Promise<User> {
  const { data, error } = await admin.auth.admin.getUserById(id)
  if (error) throw new ActionError(error.status === 404 || error.code === 'user_not_found' ? NOT_FOUND : INTERNAL)
  if (!isStaffEmail(data.user.email)) throw new ActionError(NOT_FOUND)
  return data.user
}

function accountOrThrow(user: User, profile: ProfileRow): Account {
  const account = toAccount(user, profile)
  if (!account) throw new ActionError(INTERNAL)
  return account
}

function isDuplicateUserError(error: AuthError): boolean {
  if (error.code === 'email_exists' || error.code === 'user_already_exists') return true
  return error.status === 422 && /already (been )?registered|already exists/i.test(error.message)
}

async function handleList({ admin }: Clients) {
  const users = (await listAllUsers(admin)).filter((user) => isStaffEmail(user.email))
  const profiles = await fetchProfiles(admin, users.map((user) => user.id))
  const accounts: Account[] = []
  for (const user of users) {
    const profile = profiles.get(user.id)
    const account = profile ? toAccount(user, profile) : null
    if (account) accounts.push(account)
  }
  return { accounts: sortAccounts(accounts) }
}

async function finalizeNewProfile(clients: Clients, userId: string, role: ProfileRow['role']) {
  if (role === 'ADMIN') return updateProfileAsCaller(clients.caller, userId, { role: 'ADMIN' })
  return getProfile(clients.admin, userId)
}

async function handleCreate(clients: Clients, req: Extract<ParsedRequest, { action: 'create' }>) {
  const email = staffEmail(req.username)
  const existing = await listAllUsers(clients.admin)
  if (existing.some((user) => user.email?.toLowerCase() === email)) throw new ActionError(USERNAME_TAKEN)

  const { data, error } = await clients.admin.auth.admin.createUser({
    email,
    password: req.pin,
    email_confirm: true,
    user_metadata: { full_name: req.fullName },
  })
  if (error) throw new ActionError(isDuplicateUserError(error) ? USERNAME_TAKEN : INTERNAL)

  const profile = await finalizeNewProfile(clients, data.user.id, req.role).catch(() => null)
  const account = profile ? toAccount(data.user, profile) : null
  if (!account) {
    const { error: deleteError } = await clients.admin.auth.admin.deleteUser(data.user.id)
    if (deleteError) console.error('admin-accounts: rollback of new user failed', data.user.id)
    throw new ActionError(INTERNAL)
  }
  return { account }
}

async function handleResetPin({ admin }: Clients, req: Extract<ParsedRequest, { action: 'reset_pin' }>) {
  await getStaffUser(admin, req.userId)
  const { error } = await admin.auth.admin.updateUserById(req.userId, { password: req.pin })
  if (error?.code === 'same_password') {
    throw new ActionError({ status: 422, code: 'validation', message: 'PIN baru harus berbeda dari PIN lama.' })
  }
  if (error) throw new ActionError(INTERNAL)
  // supabase-js/GoTrue expose no admin API to revoke another user's sessions by id
  // (auth.admin.signOut needs that user's JWT), so sessions are left untouched.
  return { ok: true as const, sessionsRevoked: false }
}

async function assertOtherActiveAdmin(admin: SupabaseClient, excludeId: string): Promise<void> {
  const { count, error } = await admin
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'ADMIN')
    .eq('is_active', true)
    .neq('id', excludeId)
  if (error || count === null) throw new ActionError(INTERNAL)
  if (count === 0) throw new ActionError(LAST_ADMIN)
}

async function handleSetActive(clients: Clients, req: Extract<ParsedRequest, { action: 'set_active' }>) {
  if (req.userId === clients.callerId) throw new ActionError(SELF_ACTION)
  await getStaffUser(clients.admin, req.userId)
  const before = await getProfile(clients.admin, req.userId)
  if (!before) throw new ActionError(NOT_FOUND)
  if (!req.isActive && before.role === 'ADMIN' && before.is_active) {
    await assertOtherActiveAdmin(clients.admin, req.userId)
  }

  const updated = await updateProfileAsCaller(clients.caller, req.userId, { is_active: req.isActive })
  if (!updated) throw new ActionError(INTERNAL)

  const ban_duration = req.isActive ? 'none' : BAN_FOREVER
  const { data, error } = await clients.admin.auth.admin.updateUserById(req.userId, { ban_duration })
  if (error) {
    const reverted = await updateProfileAsCaller(clients.caller, req.userId, { is_active: before.is_active })
    if (!reverted) console.error('admin-accounts: revert of is_active failed', req.userId)
    throw new ActionError(INTERNAL)
  }
  return { account: accountOrThrow(data.user, updated) }
}

export function runAction(req: ParsedRequest, clients: Clients): Promise<unknown> {
  switch (req.action) {
    case 'list':
      return handleList(clients)
    case 'create':
      return handleCreate(clients, req)
    case 'reset_pin':
      return handleResetPin(clients, req)
    case 'set_active':
      return handleSetActive(clients, req)
  }
}
