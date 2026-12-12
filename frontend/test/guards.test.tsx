import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthContext, type AuthContextValue } from '../src/context/contexts'
import { GuestRoute, ProtectedRoute, RequireResidence, RequireResidenceAdmin, RequireSuperuser } from '../src/routes/ProtectedRoute'
import { paths } from '../src/routes/paths'
import { authAs, membershipAs, person, platformUser } from './render'

// every place a guard can send you, labelled so the test can see where it ended up
const landings = [paths.login, paths.welcome, paths.home, paths.console, paths.residenceStart, '/secret']

function visit(guard: ReactNode, auth: AuthContextValue, at = '/secret') {
  render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route element={guard}>
            <Route path="/secret" element={<p>inside</p>} />
          </Route>
          {landings
            .filter((p) => p !== '/secret')
            .map((p) => (
              <Route key={p} path={p} element={<p>landed on {p}</p>} />
            ))}
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('route guards', () => {
  it('signed-out people go to log in', () => {
    visit(<ProtectedRoute />, authAs(null))
    expect(screen.getByText(`landed on ${paths.login}`)).toBeInTheDocument()
  })

  it('signed-in people get through', () => {
    visit(<ProtectedRoute />, authAs(person))
    expect(screen.getByText('inside')).toBeInTheDocument()
  })

  it('residence pages need a residence', () => {
    visit(<RequireResidence />, authAs(person))
    expect(screen.getByText(`landed on ${paths.residenceStart}`)).toBeInTheDocument()
  })

  it('the platform account is sent to the residence list instead', () => {
    visit(<RequireResidence />, authAs(platformUser))
    expect(screen.getByText(`landed on ${paths.console}`)).toBeInTheDocument()
  })

  it('review pages are for owners and admins only', () => {
    visit(<RequireResidenceAdmin />, authAs(person, membershipAs('resident')))
    expect(screen.getByText(`landed on ${paths.home}`)).toBeInTheDocument()
  })

  it('admins get into review pages', () => {
    visit(<RequireResidenceAdmin />, authAs(person, membershipAs('admin')))
    expect(screen.getByText('inside')).toBeInTheDocument()
  })

  it('platform pages turn everyone else away', () => {
    visit(<RequireSuperuser />, authAs(person, membershipAs('owner')))
    expect(screen.getByText(`landed on ${paths.home}`)).toBeInTheDocument()
  })

  it('log in and sign up are only for signed-out people', () => {
    visit(<GuestRoute />, authAs(person))
    expect(screen.getByText(`landed on ${paths.home}`)).toBeInTheDocument()
  })
})
