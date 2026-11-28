import { supabase } from '../../supabase'
import { readNumeric } from '../money'

export interface DbError {
  message?: string
  code?: string
}

export interface MutationResult {
  success: boolean
  error: string | null
}

export function formatDbError(error: DbError | null, fallback: string): string {
  const message = error?.message?.trim() ?? ''
  if (error?.code === '23505') {
    return 'Data yang sama sudah ada.'
  }
  if (error?.code === '23514') {
    return 'Nilai tidak memenuhi batas yang diizinkan.'
  }
  if (error?.code === '23503') {
    return 'Data yang dipilih tidak ditemukan.'
  }
  if (/row-level security|akses ditolak/i.test(message)) {
    return 'Akses ditolak: hanya ADMIN yang berhak mengubah data keuangan.'
  }
  return message || fallback
}

export function requireNumber(value: unknown): number | null {
  const parsed = readNumeric(value)
  if (parsed === null || !Number.isFinite(parsed)) return null
  return parsed
}

export async function currentUserId(): Promise<{ id: string } | { error: string }> {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) {
    return { error: formatDbError(error, 'Akses ditolak: pengguna belum login.') }
  }
  return { id: data.user.id }
}

export function relationName(value: { name: string } | { name: string }[] | null): string {
  if (Array.isArray(value)) return value[0]?.name || ''
  return value?.name || ''
}
