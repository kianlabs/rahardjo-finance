import { describe, it, expect } from 'vitest'
import { buttonVariants } from './button'
import { badgeVariants } from './badge'

describe('UI Components Design System', () => {
  describe('buttonVariants', () => {
    it('generates correct classes for default variant with touch target', () => {
      const cls = buttonVariants({ variant: 'default', size: 'default' })
      expect(cls).toContain('bg-[#2B1B14]')
      expect(cls).toContain('text-[#FFFDF8]')
      expect(cls).toContain('rounded-[10px]')
      expect(cls).toContain('min-h-[44px]')
    })

    it('generates correct classes for primary and amber variants', () => {
      const primaryCls = buttonVariants({ variant: 'primary' })
      expect(primaryCls).toContain('bg-[#B07335]')
      expect(primaryCls).toContain('text-[#FFFDF8]')
      expect(primaryCls).toContain('hover:bg-[#9C632C]')

      const amberCls = buttonVariants({ variant: 'amber' })
      expect(amberCls).toContain('bg-[#B07335]')
      expect(amberCls).toContain('text-[#FFFDF8]')
    })

    it('generates correct classes for secondary variant', () => {
      const cls = buttonVariants({ variant: 'secondary' })
      expect(cls).toContain('bg-[#F3E6D2]')
      expect(cls).toContain('text-[#2A1A12]')
      expect(cls).toContain('hover:bg-[#EBDBC3]')
    })

    it('generates correct classes for outline variant', () => {
      const cls = buttonVariants({ variant: 'outline' })
      expect(cls).toContain('border-[#E9DCCB]')
      expect(cls).toContain('bg-white/60')
      expect(cls).toContain('text-[#2A1A12]')
      expect(cls).toContain('hover:bg-[#F6EFE4]')
    })

    it('generates correct classes for destructive variant', () => {
      const cls = buttonVariants({ variant: 'destructive' })
      expect(cls).toContain('bg-[#F9DDD8]')
      expect(cls).toContain('text-[#8F2A1E]')
      expect(cls).toContain('border-[#F0BCB5]')
      expect(cls).toContain('hover:bg-[#F5C7C0]')
    })
  })

  describe('badgeVariants', () => {
    it('applies good status tone', () => {
      const cls = badgeVariants({ variant: 'good' })
      expect(cls).toContain('bg-[#E3F0E0]')
      expect(cls).toContain('text-[#285A33]')
      expect(cls).toContain('border-[#CEE4C9]')
    })

    it('applies warning and warn status tone', () => {
      const warnCls = badgeVariants({ variant: 'warn' })
      expect(warnCls).toContain('bg-[#FBEBC2]')
      expect(warnCls).toContain('text-[#6B4600]')
      expect(warnCls).toContain('border-[#F3DB98]')

      const warningCls = badgeVariants({ variant: 'warning' })
      expect(warningCls).toContain('bg-[#FBEBC2]')
      expect(warningCls).toContain('text-[#6B4600]')
    })

    it('applies bad and destructive status tone', () => {
      const badCls = badgeVariants({ variant: 'bad' })
      expect(badCls).toContain('bg-[#F9DDD8]')
      expect(badCls).toContain('text-[#8F2A1E]')
      expect(badCls).toContain('border-[#F0BCB5]')

      const destCls = badgeVariants({ variant: 'destructive' })
      expect(destCls).toContain('bg-[#F9DDD8]')
      expect(destCls).toContain('text-[#8F2A1E]')
    })

    it('applies neutral status tone', () => {
      const cls = badgeVariants({ variant: 'neutral' })
      expect(cls).toContain('bg-[#F0E6D6]')
      expect(cls).toContain('text-[#2A1A12]')
      expect(cls).toContain('border-[#E2D4BF]')
    })
  })

  describe('UI States', () => {
    it('verifies Skeleton exports and basic styling', async () => {
      const { Skeleton } = await import('./states')
      expect(typeof Skeleton).toBe('function')
    })

    it('verifies EmptyState, ErrorState, AccessDeniedState, and OfflineNotice components exist', async () => {
      const { EmptyState, ErrorState, AccessDeniedState, OfflineNotice } = await import('./states')
      expect(typeof EmptyState).toBe('function')
      expect(typeof ErrorState).toBe('function')
      expect(typeof AccessDeniedState).toBe('function')
      expect(typeof OfflineNotice).toBe('function')
    })
  })
})
