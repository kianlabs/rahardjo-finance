import { describe, expect, it } from 'vitest'

import { resolveDensity } from './density'

describe('resolveDensity', () => {
  it('should use touch density for BARISTA on any device', () => {
    // Arrange / Act / Assert
    expect(resolveDensity('BARISTA', false)).toBe('touch')
    expect(resolveDensity('BARISTA', true)).toBe('touch')
  })

  it('should use desktop density for ADMIN with a mouse or trackpad', () => {
    expect(resolveDensity('ADMIN', false)).toBe('desktop')
  })

  it('should use touch density for ADMIN on a touch screen', () => {
    expect(resolveDensity('ADMIN', true)).toBe('touch')
  })
})
