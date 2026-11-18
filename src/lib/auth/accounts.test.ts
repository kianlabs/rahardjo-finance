import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const functions = vi.hoisted(() => ({ invoke: vi.fn() }))
vi.mock('@/lib/supabase', () => ({ supabase: { functions } }))

import {
  ACCOUNTS_FALLBACK_ERROR,
  createAccount,
  listAccounts,
  normalizeUsername,
  resetAccountPin,
  setAccountActive,
  validateCreateAccount,
  validateResetPin,
  type Account,
} from './accounts'

const account: Account = {
  id: '6f0c0f1e-1111-4a4a-9c9c-000000000001',
  username: 'budi',
  fullName: 'Budi Santoso',
  role: 'BARISTA',
  isActive: true,
  createdAt: '2026-11-18T03:00:00.000Z',
  lastSignInAt: null,
}

function httpError(status: number, body: unknown): FunctionsHttpError {
  const response = new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
  return new FunctionsHttpError(response)
}

beforeEach(() => {
  functions.invoke.mockReset()
})

describe('admin-accounts client', () => {
  it('list mengirim body yang tepat dan mengembalikan daftar akun', async () => {
    functions.invoke.mockResolvedValue({ data: { data: { accounts: [account] } }, error: null })
    const result = await listAccounts()
    expect(functions.invoke).toHaveBeenCalledWith('admin-accounts', { body: { action: 'list' } })
    expect(result).toEqual({ data: [account], error: null, code: null })
  })

  it('create mengirim body yang tepat dan mengembalikan akun baru', async () => {
    functions.invoke.mockResolvedValue({ data: { data: { account } }, error: null })
    const input = { username: 'budi', fullName: 'Budi Santoso', role: 'BARISTA' as const, pin: '583920' }
    const result = await createAccount(input)
    expect(functions.invoke).toHaveBeenCalledWith('admin-accounts', {
      body: { action: 'create', username: 'budi', fullName: 'Budi Santoso', role: 'BARISTA', pin: '583920' },
    })
    expect(result.data).toEqual(account)
  })

  it('reset_pin mengirim body yang tepat dan meneruskan sessionsRevoked', async () => {
    functions.invoke.mockResolvedValue({ data: { data: { ok: true, sessionsRevoked: false } }, error: null })
    const result = await resetAccountPin(account.id, '694037')
    expect(functions.invoke).toHaveBeenCalledWith('admin-accounts', {
      body: { action: 'reset_pin', userId: account.id, pin: '694037' },
    })
    expect(result).toEqual({ data: { ok: true, sessionsRevoked: false }, error: null, code: null })
  })

  it('set_active mengirim body yang tepat dan mengembalikan akun', async () => {
    const inactive = { ...account, isActive: false }
    functions.invoke.mockResolvedValue({ data: { data: { account: inactive } }, error: null })
    const result = await setAccountActive(account.id, false)
    expect(functions.invoke).toHaveBeenCalledWith('admin-accounts', {
      body: { action: 'set_active', userId: account.id, isActive: false },
    })
    expect(result.data).toEqual(inactive)
  })

  it('FunctionsHttpError dengan body JSON memakai pesan dan kode dari kontrak', async () => {
    const error = httpError(409, { error: { code: 'username_taken', message: 'Username sudah dipakai' } })
    functions.invoke.mockResolvedValue({ data: null, error })
    const result = await createAccount({ username: 'budi', fullName: 'Budi', role: 'BARISTA', pin: '583920' })
    expect(result).toEqual({ data: null, error: 'Username sudah dipakai', code: 'username_taken' })
  })

  it('FunctionsHttpError dengan body tak dikenal memakai pesan cadangan', async () => {
    functions.invoke.mockResolvedValue({ data: null, error: httpError(500, { message: 'boom' }) })
    const result = await setAccountActive(account.id, true)
    expect(result).toEqual({ data: null, error: ACCOUNTS_FALLBACK_ERROR, code: null })
  })

  it('kegagalan jaringan dan exception memakai pesan cadangan', async () => {
    functions.invoke.mockResolvedValueOnce({ data: null, error: new FunctionsFetchError(new TypeError('fetch')) })
    expect((await listAccounts()).error).toBe(ACCOUNTS_FALLBACK_ERROR)
    functions.invoke.mockRejectedValueOnce(new Error('offline'))
    expect((await listAccounts()).error).toBe(ACCOUNTS_FALLBACK_ERROR)
  })

  it('respons sukses dengan bentuk salah memakai pesan cadangan', async () => {
    functions.invoke.mockResolvedValue({ data: { data: { accounts: 'x' } }, error: null })
    expect(await listAccounts()).toEqual({ data: null, error: ACCOUNTS_FALLBACK_ERROR, code: null })
  })
})

describe('aturan form akun', () => {
  const valid = { fullName: '  Budi Santoso ', username: ' Budi.S ', role: 'BARISTA' as const, pin: '583920', confirmPin: '583920' }

  it('normalizeUsername memangkas spasi dan mengecilkan huruf', () => {
    expect(normalizeUsername('  Budi.S  ')).toBe('budi.s')
  })

  it('validateCreateAccount menormalkan input valid', () => {
    expect(validateCreateAccount(valid)).toEqual({
      success: true,
      data: { fullName: 'Budi Santoso', username: 'budi.s', role: 'BARISTA', pin: '583920' },
    })
  })

  it('validateCreateAccount memberi error per field', () => {
    const result = validateCreateAccount({ ...valid, fullName: ' ', username: 'b!', pin: '111111' })
    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.errors.fullName).toBe('Nama lengkap wajib diisi')
    expect(result.errors.username).toMatch(/Username/)
    expect(result.errors.pin).toBe('PIN terlalu mudah ditebak')
  })

  it('validateCreateAccount menolak nama lebih dari 100 karakter dan konfirmasi berbeda', () => {
    const long = validateCreateAccount({ ...valid, fullName: 'a'.repeat(101) })
    expect(long.success ? undefined : long.errors.fullName).toBe('Nama lengkap maksimal 100 karakter')
    const mismatch = validateCreateAccount({ ...valid, confirmPin: '583921' })
    expect(mismatch.success ? undefined : mismatch.errors.confirmPin).toBe('Konfirmasi PIN tidak sama')
  })

  it('validateResetPin menolak PIN lemah dan menerima PIN kuat', () => {
    const weak = validateResetPin({ pin: '123456', confirmPin: '123456' })
    expect(weak.success ? undefined : weak.errors.pin).toBe('PIN terlalu mudah ditebak')
    expect(validateResetPin({ pin: '694037', confirmPin: '694037' })).toEqual({ success: true, data: '694037' })
  })
})
