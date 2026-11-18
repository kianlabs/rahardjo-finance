import { createContext, useContext } from 'react'

import type { UserRole } from '@/lib/auth/access'

/**
 * touch: baristas on phones/tablets (and anyone on a coarse pointer) get large controls.
 * desktop: Owner/Finance on a laptop get a denser layout.
 */
export type Density = 'touch' | 'desktop'

export function resolveDensity(role: UserRole, coarsePointer: boolean): Density {
  return role === 'BARISTA' || coarsePointer ? 'touch' : 'desktop'
}

export const DensityContext = createContext<Density>('desktop')

export function useDensity(): Density {
  return useContext(DensityContext)
}
