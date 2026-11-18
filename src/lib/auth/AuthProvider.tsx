import type { ReactNode } from 'react'

import { AuthContext } from './AuthContext'
import { useAuthManager } from './useAuthManager'

export function AuthProvider({ children }: { children: ReactNode }) {
  const auth = useAuthManager()

  return (
    <AuthContext.Provider value={auth}>
      {children}
    </AuthContext.Provider>
  )
}
