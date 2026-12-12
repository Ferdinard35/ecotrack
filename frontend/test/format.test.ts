import { afterEach, describe, expect, it, vi } from 'vitest'
import { firstName, greeting, initials, plural, timeAgo } from '../src/lib/format'

describe('format helpers', () => {
  afterEach(() => vi.useRealTimers())

  it('initials take the first and last name', () => {
    expect(initials('Kofi Mensah')).toBe('KM')
    expect(initials('  ama  serwaa  boateng ')).toBe('AB')
    expect(initials('Yaw')).toBe('Y')
  })

  it('firstName and plural', () => {
    expect(firstName('Efua Boateng')).toBe('Efua')
    expect(plural(1, 'report')).toBe('1 report')
    expect(plural(3, 'report')).toBe('3 reports')
    expect(plural(2, 'person', 'people')).toBe('2 people')
  })

  it('greets by time of day', () => {
    expect(greeting(new Date(2026, 0, 1, 8))).toBe('Good morning')
    expect(greeting(new Date(2026, 0, 1, 14))).toBe('Good afternoon')
    expect(greeting(new Date(2026, 0, 1, 20))).toBe('Good evening')
  })

  it('timeAgo reads like a person would say it', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-10T12:00:00Z'))
    expect(timeAgo('2026-06-10T11:59:50Z')).toBe('just now')
    expect(timeAgo('2026-06-10T10:00:00Z')).toBe('2 hours ago')
    expect(timeAgo('2026-06-09T12:00:00Z')).toBe('yesterday')
  })
})
