import { supabase } from '../supabase'
import type { UserProfile } from './types'

interface ProfileRow {
  id: string
  full_name: string
  role: string
  is_active: boolean
}

export async function fetchUserProfile(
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
