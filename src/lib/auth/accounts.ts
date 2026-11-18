import { FunctionsHttpError } from '@supabase/supabase-js'
import { z } from 'zod'
import { supabase } from '@/lib/supabase'
import { pinSchema, usernameSchema } from './credentials'
import { isWeakPin, WEAK_PIN_MESSAGE } from './pin'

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

export interface AccountResult<T> {
  data: T | null
  error: string | null
  /** Contract error code (e.g. `username_taken`) so the UI can attach the message to a field. */
  code: string | null
}

export interface CreateAccountInput {
  username: string
  fullName: string
  role: AccountRole
  pin: string
}

export interface ResetPinResult {
  ok: true
  sessionsRevoked?: boolean
}

export const ACCOUNTS_FALLBACK_ERROR = 'Gagal menghubungi server. Coba lagi.'
const FUNCTION_NAME = 'admin-accounts'

const accountSchema = z.object({
  id: z.string(),
  username: z.string(),
  fullName: z.string(),
  role: z.enum(['ADMIN', 'BARISTA']),
  isActive: z.boolean(),
  createdAt: z.string(),
  lastSignInAt: z.string().nullable(),
})
const listSchema = z.object({ accounts: z.array(accountSchema) })
const singleSchema = z.object({ account: accountSchema })
const resetSchema = z.object({ ok: z.literal(true), sessionsRevoked: z.boolean().optional() })
const errorBodySchema = z.object({ error: z.object({ code: z.string(), message: z.string().min(1) }) })

type AccountRequest =
  | { action: 'list' }
  | ({ action: 'create' } & CreateAccountInput)
  | { action: 'reset_pin'; userId: string; pin: string }
  | { action: 'set_active'; userId: string; isActive: boolean }

function failure<T>(error: string, code: string | null = null): AccountResult<T> {
  return { data: null, error, code }
}

/** Reads `{ error: { code, message } }` from a non-2xx response; anything else becomes the generic message. */
async function describeError<T>(error: unknown): Promise<AccountResult<T>> {
  if (!(error instanceof FunctionsHttpError)) return failure(ACCOUNTS_FALLBACK_ERROR)
  const response: unknown = error.context
  if (!(response instanceof Response)) return failure(ACCOUNTS_FALLBACK_ERROR)
  try {
    const parsed = errorBodySchema.safeParse(await response.json())
    if (!parsed.success) return failure(ACCOUNTS_FALLBACK_ERROR)
    return failure(parsed.data.error.message, parsed.data.error.code)
  } catch {
    return failure(ACCOUNTS_FALLBACK_ERROR)
  }
}

async function invokeAccounts<T>(body: AccountRequest, schema: z.ZodType<T>): Promise<AccountResult<T>> {
  try {
    const { data, error } = await supabase.functions.invoke<unknown>(FUNCTION_NAME, { body })
    if (error) return describeError<T>(error)
    const envelope = z.object({ data: schema }).safeParse(data)
    if (!envelope.success) return failure(ACCOUNTS_FALLBACK_ERROR)
    return { data: envelope.data.data, error: null, code: null }
  } catch {
    return failure(ACCOUNTS_FALLBACK_ERROR)
  }
}

export async function listAccounts(): Promise<AccountResult<Account[]>> {
  const result = await invokeAccounts({ action: 'list' }, listSchema)
  return { ...result, data: result.data?.accounts ?? null }
}

export async function createAccount(input: CreateAccountInput): Promise<AccountResult<Account>> {
  const result = await invokeAccounts({ action: 'create', ...input }, singleSchema)
  return { ...result, data: result.data?.account ?? null }
}

export function resetAccountPin(userId: string, pin: string): Promise<AccountResult<ResetPinResult>> {
  return invokeAccounts({ action: 'reset_pin', userId, pin }, resetSchema)
}

export async function setAccountActive(userId: string, isActive: boolean): Promise<AccountResult<Account>> {
  const result = await invokeAccounts({ action: 'set_active', userId, isActive }, singleSchema)
  return { ...result, data: result.data?.account ?? null }
}

// ---- Client-side rules (mirror the server so feedback is instant; the server stays authoritative) ----

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase()
}

const fullNameSchema = z
  .string()
  .trim()
  .min(1, 'Nama lengkap wajib diisi')
  .max(100, 'Nama lengkap maksimal 100 karakter')

export const newPinSchema = pinSchema.refine((pin) => !isWeakPin(pin), { message: WEAK_PIN_MESSAGE })

const createAccountSchema = z
  .object({
    fullName: fullNameSchema,
    username: usernameSchema,
    role: z.enum(['ADMIN', 'BARISTA']),
    pin: newPinSchema,
    confirmPin: z.string(),
  })
  .refine((value) => value.confirmPin === value.pin, {
    message: 'Konfirmasi PIN tidak sama',
    path: ['confirmPin'],
  })

const resetPinFormSchema = z
  .object({ pin: newPinSchema, confirmPin: z.string() })
  .refine((value) => value.confirmPin === value.pin, {
    message: 'Konfirmasi PIN tidak sama',
    path: ['confirmPin'],
  })

export interface CreateAccountForm {
  fullName: string
  username: string
  role: AccountRole
  pin: string
  confirmPin: string
}

export interface ResetPinForm {
  pin: string
  confirmPin: string
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>

export type Validation<TInput, TForm> =
  | { success: true; data: TInput }
  | { success: false; errors: FieldErrors<TForm> }

function firstIssues<TForm>(issues: z.core.$ZodIssue[]): FieldErrors<TForm> {
  const errors: FieldErrors<TForm> = {}
  for (const issue of issues) {
    const key = issue.path[0] as keyof TForm
    if (!errors[key]) errors[key] = issue.message
  }
  return errors
}

export function validateCreateAccount(values: CreateAccountForm): Validation<CreateAccountInput, CreateAccountForm> {
  const parsed = createAccountSchema.safeParse(values)
  if (!parsed.success) return { success: false, errors: firstIssues<CreateAccountForm>(parsed.error.issues) }
  const { fullName, username, role, pin } = parsed.data
  return { success: true, data: { fullName, username, role, pin } }
}

export function validateResetPin(values: ResetPinForm): Validation<string, ResetPinForm> {
  const parsed = resetPinFormSchema.safeParse(values)
  if (!parsed.success) return { success: false, errors: firstIssues<ResetPinForm>(parsed.error.issues) }
  return { success: true, data: parsed.data.pin }
}
