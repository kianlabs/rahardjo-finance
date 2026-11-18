import { describe, expect, it } from 'vitest'

import { badgeVariants } from './badge'
import { buttonVariants } from './button'

describe('buttonVariants', () => {
  it('should use primary theme tokens with a mobile touch target for the default variant', () => {
    const cls = buttonVariants({ variant: 'default', size: 'default' })

    expect(cls).toContain('bg-primary')
    expect(cls).toContain('text-primary-foreground')
    expect(cls).toContain('h-11')
  })

  it('should keep legacy primary and amber variants on the primary token', () => {
    for (const variant of ['primary', 'amber'] as const) {
      const cls = buttonVariants({ variant })

      expect(cls).toContain('bg-primary')
      expect(cls).toContain('hover:bg-primary/90')
    }
  })

  it('should use secondary tokens for the secondary variant', () => {
    expect(buttonVariants({ variant: 'secondary' })).toContain('bg-secondary')
  })

  it('should render outline on the card surface with a border', () => {
    const cls = buttonVariants({ variant: 'outline' })

    expect(cls).toContain('border')
    expect(cls).toContain('bg-card')
  })

  it('should use danger tokens for the destructive variant', () => {
    const cls = buttonVariants({ variant: 'destructive' })

    expect(cls).toContain('bg-danger-soft')
    expect(cls).toContain('text-danger-foreground')
    expect(cls).toContain('border-danger-border')
  })

  it('should not contain hardcoded hex colors in any variant', () => {
    const variants = ['default', 'primary', 'amber', 'secondary', 'outline', 'destructive', 'ghost', 'link'] as const

    for (const variant of variants) {
      expect(buttonVariants({ variant })).not.toMatch(/#[0-9a-f]{3,8}/i)
    }
  })
})

describe('badgeVariants', () => {
  it('should apply success tokens when variant is good', () => {
    const cls = badgeVariants({ variant: 'good' })

    expect(cls).toContain('bg-success-soft')
    expect(cls).toContain('text-success-foreground')
    expect(cls).toContain('border-success-border')
  })

  it('should apply warning tokens when variant is warn or warning', () => {
    for (const variant of ['warn', 'warning'] as const) {
      const cls = badgeVariants({ variant })

      expect(cls).toContain('bg-warning-soft')
      expect(cls).toContain('text-warning-foreground')
    }
  })

  it('should apply danger tokens when variant is bad or destructive', () => {
    for (const variant of ['bad', 'destructive'] as const) {
      const cls = badgeVariants({ variant })

      expect(cls).toContain('bg-danger-soft')
      expect(cls).toContain('text-danger-foreground')
    }
  })

  it('should render neutral on the card surface', () => {
    const cls = badgeVariants({ variant: 'neutral' })

    expect(cls).toContain('bg-card')
    expect(cls).toContain('text-foreground')
  })
})

describe('UI states', () => {
  it('should export all state components', async () => {
    const { Skeleton, EmptyState, ErrorState, AccessDeniedState, OfflineNotice } = await import('./states')

    for (const component of [Skeleton, EmptyState, ErrorState, AccessDeniedState, OfflineNotice]) {
      expect(typeof component).toBe('function')
    }
  })
})
