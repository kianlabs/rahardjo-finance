import { supabase } from '../supabase'
import type { UserProfile } from './types'

interface ProfileRow {
  id: string
  full_name: string
  role: string
  is_active: boolean
}

const inFlight = new Map<string, Promise<UserProfile | null>>()

/** Concurrent callers for the same user (session restore, auth events, sign-in) share one request. */
export function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  const pending = inFlight.get(userId)
  if (pending) return pending
  const request = requestUserProfile(userId).finally(() => inFlight.delete(userId))
  inFlight.set(userId, request)
  return request
}

async function requestUserProfile(
  userId: string
): Promise<UserProfile | null> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, role, is_active')
      .eq('id', userId)
      .maybeSingle<ProfileRow>()

    if (error || !data || !data.is_active) {
      return null
    }

    if (data.role !== 'ADMIN' && data.role !== 'BARISTA') {
      return null
    }

    return {
      id: data.id,
      fullName: data.full_name,
      role: data.role,
    }
  } catch {
    return null
  }
}

export async function updateUserFullName(
  userId: string,
  newFullName: string
): Promise<{ success: boolean; error: string | null }> {
  try {
    const trimmed = newFullName.trim()
    if (!trimmed || trimmed.length < 2) {
      return { success: false, error: 'Nama minimal 2 karakter' }
    }
    if (trimmed.length > 50) {
      return { success: false, error: 'Nama maksimal 50 karakter' }
    }

    const { error } = await supabase
      .from('profiles')
      .update({ full_name: trimmed })
      .eq('id', userId)

    if (error) {
      return { success: false, error: error.message }
    }

    return { success: true, error: null }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Gagal memperbarui nama',
    }
  }
}
