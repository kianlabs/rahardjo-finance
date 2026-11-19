import { useCallback, useEffect, useState } from 'react'

import { supabase } from '../supabase'
import { toStaffEmail } from './credentials'
import { fetchUserProfile } from './profile'
import type {
  AuthContextValue,
  AuthErrorResult,
  AuthState,
} from './types'

async function performSignIn(
  username: string,
  pin: string
): Promise<{ error: AuthErrorResult | null; state?: AuthState }> {
  try {
    const email = toStaffEmail(username)
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: pin,
    })

    if (error) {
      return { error: { message: error.message, status: error.status } }
    }

    if (!data.user) {
      return { error: { message: 'Username atau PIN salah' } }
    }

    const profile = await fetchUserProfile(data.user.id)
    if (!profile) {
      await supabase.auth.signOut()
      return {
        error: { message: 'Username atau PIN salah' },
        state: { status: 'signedOut' },
      }
    }

    return { error: null, state: { status: 'signedIn', profile } }
  } catch (err) {
    return {
      error: {
        message: err instanceof Error ? err.message : 'Terjadi kesalahan sistem',
      },
    }
  }
}

async function performSignOut(): Promise<void> {
  try {
    await supabase.auth.signOut()
  } catch {
    // Abaikan kegagalan jaringan saat logout
  }
}

function useAuthSessionListener(syncUser: (id: string | null) => Promise<void>) {
  useEffect(() => {
    let active = true

    async function load() {
      try {
        const { data, error } = await supabase.auth.getSession()
        if (!active) return
        if (error || !data.session?.user) {
          await syncUser(null)
          return
        }
        await syncUser(data.session.user.id)
      } catch {
        if (active) await syncUser(null)
      }
    }

    void load()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // load() already restores the session; INITIAL_SESSION would repeat the profile fetch.
      if (!active || event === 'INITIAL_SESSION') return
      // Deferred so Supabase calls made by syncUser never run inside the auth lock held during this callback.
      setTimeout(() => {
        if (active) void syncUser(session?.user?.id ?? null)
      }, 0)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [syncUser])
}

export function useAuthManager(): AuthContextValue {
  const [authState, setAuthState] = useState<AuthState>({ status: 'loading' })

  const syncUser = useCallback(async (userId: string | null) => {
    if (!userId) {
      setAuthState({ status: 'signedOut' })
      return
    }

    const profile = await fetchUserProfile(userId)
    if (!profile) {
      await performSignOut()
      setAuthState({ status: 'signedOut' })
      return
    }

    setAuthState({ status: 'signedIn', profile })
  }, [])

  useAuthSessionListener(syncUser)

  const signIn = useCallback(async (username: string, pin: string) => {
    const result = await performSignIn(username, pin)
    if (result.state) setAuthState(result.state)
    return { error: result.error }
  }, [])

  const signOut = useCallback(async (): Promise<void> => {
    await performSignOut()
    setAuthState({ status: 'signedOut' })
  }, [])

  return { ...authState, state: authState, signIn, signOut }
}
