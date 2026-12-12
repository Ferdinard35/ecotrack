import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DesktopNav } from '../src/components/Nav'
import { authAs, membershipAs, person, platformUser, renderPage } from './render'

const links = () =>
  within(screen.getByRole('navigation', { name: 'Main' }))
    .getAllByRole('link')
    .map((a) => a.textContent?.trim())
    .filter(Boolean)

describe('navigation per role', () => {
  it('the logo and name go to the home screen', () => {
    renderPage(<DesktopNav />, { auth: authAs(person, membershipAs('resident')) })
    expect(screen.getByRole('link', { name: 'EcoTrack home' })).toHaveAttribute('href', '/')
  })

  it('a resident gets Home, Explore, Report and Account', () => {
    renderPage(<DesktopNav />, { auth: authAs(person, membershipAs('resident')) })
    const items = links().join(' | ')
    for (const label of ['Home', 'Explore', 'Report', 'Account']) expect(items).toContain(label)
    expect(items).not.toContain('Review')
  })

  it('owners and admins also get Review', () => {
    for (const role of ['owner', 'admin'] as const) {
      const { unmount } = renderPage(<DesktopNav />, { auth: authAs(person, membershipAs(role)) })
      expect(links().join(' | ')).toContain('Review')
      unmount()
    }
  })

  it('someone without a residence only sees Account', () => {
    renderPage(<DesktopNav />, { auth: authAs(person) })
    const items = links().join(' | ')
    expect(items).toContain('Account')
    expect(items).not.toContain('Report')
  })

  it('the platform account gets Residences, Accounts and Categories, and no name or role is shown', () => {
    renderPage(<DesktopNav />, { auth: authAs(platformUser) })
    const items = links().join(' | ')
    expect(items).toContain('Residences')
    expect(items).toContain('Accounts')
    expect(items).toContain('Categories')
    expect(document.body.textContent).not.toContain(platformUser.name)
    expect(items).not.toContain('Home')
    expect(document.body.textContent).not.toMatch(/superuser|management/i)
  })
})
