import { describe, it, expect } from 'vitest'

describe('Example Test', () => {
  it('should pass', () => {
    expect(true).toBe(true)
  })

  it('should demonstrate vitest works', () => {
    const value = { name: 'test' }
    expect(value.name).toBe('test')
  })
})