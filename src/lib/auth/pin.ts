import { z } from 'zod'
import { supabase } from '../supabase'
import { pinSchema } from './credentials'

export const WEAK_PIN_MESSAGE = 'PIN terlalu mudah ditebak'
const COMMON_WEAK_PINS = new Set(['123123', '112233'])

export interface ChangePinResult {
  success: boolean
  error: string | null
  warning?: string
}

function isStraightSequence(pin: string): boolean {
  const digits = [...pin].map(Number)
  const step = digits[1] - digits[0]
  if (Math.abs(step) !== 1) return false
  return digits.every((digit, index) => index === 0 || digit - digits[index - 1] === step)
}

/** True for repeated digits, straight ascending/descending runs, and a few very common PINs. */
export function isWeakPin(pin: string): boolean {
  if (/^(\d)\1+$/.test(pin)) return true
  if (COMMON_WEAK_PINS.has(pin)) return true
  return isStraightSequence(pin)
}

export const changePinSchema = z
  .object({
    currentPin: pinSchema,
    newPin: pinSchema.refine((pin) => !isWeakPin(pin), { message: WEAK_PIN_MESSAGE }),
    confirmPin: pinSchema,
  })
  .refine((value) => value.newPin !== value.currentPin, {
    message: 'PIN baru harus berbeda dari PIN saat ini',
    path: ['newPin'],
  })
  .refine((value) => value.confirmPin === value.newPin, {
    message: 'Konfirmasi PIN tidak sama',
    path: ['confirmPin'],
  })

export type ChangePinInput = z.infer<typeof changePinSchema>

interface AuthErrorLike {
  status?: number
  code?: string
  message?: string
}

function isRateLimited(error: AuthErrorLike): boolean {
  return (
    error.status === 429 ||
    error.code === 'over_request_rate_limit' ||
    /rate limit/i.test(error.message ?? '')
  )
}

const RATE_LIMIT_MESSAGE = 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.'

async function verifyCurrentPin(email: string, currentPin: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email, password: currentPin })
  if (!error) return null
  return isRateLimited(error) ? RATE_LIMIT_MESSAGE : 'PIN lama salah'
}

async function revokeOtherSessions(): Promise<string | undefined> {
  const warning = 'PIN berhasil diganti, tetapi perangkat lain belum otomatis keluar.'
  try {
    const { error } = await supabase.auth.signOut({ scope: 'others' })
    return error ? warning : undefined
  } catch {
    return warning
  }
}

export async function changeOwnPin(input: {
  currentPin: string
  newPin: string
}): Promise<ChangePinResult> {
  try {
    const { data, error: userError } = await supabase.auth.getUser()
    const email = data.user?.email
    if (userError || !email) {
      return { success: false, error: 'Sesi tidak valid. Silakan masuk kembali.' }
    }
    const verifyError = await verifyCurrentPin(email, input.currentPin)
    if (verifyError) return { success: false, error: verifyError }

    const { error: updateError } = await supabase.auth.updateUser({ password: input.newPin })
    if (updateError) {
      if (isRateLimited(updateError)) return { success: false, error: RATE_LIMIT_MESSAGE }
      if (updateError.code === 'weak_password') return { success: false, error: WEAK_PIN_MESSAGE }
      return { success: false, error: 'Gagal mengganti PIN. Coba lagi.' }
    }
    const warning = await revokeOtherSessions()
    return warning ? { success: true, error: null, warning } : { success: true, error: null }
  } catch {
    return { success: false, error: 'Terjadi kegagalan jaringan. Coba lagi.' }
  }
}
