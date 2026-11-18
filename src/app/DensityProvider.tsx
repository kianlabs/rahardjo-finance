import { useEffect, useSyncExternalStore, type ReactNode } from 'react'

import type { UserRole } from '@/lib/auth/access'
import { DensityContext, resolveDensity } from './density'

const COARSE_QUERY = '(pointer: coarse)'

function subscribeCoarse(onChange: () => void) {
  const mql = window.matchMedia(COARSE_QUERY)
  mql.addEventListener('change', onChange)
  return () => mql.removeEventListener('change', onChange)
}

export function DensityProvider({ role, children }: { role: UserRole; children: ReactNode }) {
  const coarse = useSyncExternalStore(
    subscribeCoarse,
    () => window.matchMedia(COARSE_QUERY).matches,
    () => false,
  )
  const density = resolveDensity(role, coarse)

  // Global CSS in index.css enlarges controls under [data-density='touch'].
  useEffect(() => {
    const root = document.documentElement
    root.dataset.density = density
    return () => {
      delete root.dataset.density
    }
  }, [density])

  return <DensityContext.Provider value={density}>{children}</DensityContext.Provider>
}
