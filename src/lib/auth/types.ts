import type { UserRole } from './access'

export interface UserProfile {
  id: string
  fullName: string
  role: UserRole
}

export type AuthState =
  | { status: 'loading'; profile?: undefined }
  | { status: 'signedOut'; profile?: undefined }
  | { status: 'signedIn'; profile: UserProfile }

export interface AuthErrorResult {
  message: string
  status?: number
}

export type AuthContextValue = {
  state: AuthState
  signIn: (username: string, pin: string) => Promise<{ error: AuthErrorResult | null }>
  signOut: () => Promise<void>
} & AuthState
