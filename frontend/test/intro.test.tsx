import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { introStorage } from '../src/lib/introStorage'
import WelcomePage from '../src/pages/welcome/WelcomePage'
import { paths } from '../src/routes/paths'
import { authAs, person, renderPage } from './render'

const routes = [
  { path: paths.login, element: <h1>Log in page</h1> },
  { path: paths.home, element: <h1>Home page</h1> },
]

beforeEach(() => localStorage.clear())

describe('intro screen', () => {
  it('plays on the first visit and the whole screen continues to log in', async () => {
    renderPage(<WelcomePage />, { at: paths.welcome, routes })
    expect(screen.getByRole('heading', { name: 'EcoTrack' })).toBeInTheDocument()
    expect(screen.getByText(/make our environment better/i)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Continue to log in' }))
    expect(await screen.findByText('Log in page')).toBeInTheDocument()
    expect(introStorage.seen()).toBe(true)
  })

  it('Space continues too', async () => {
    renderPage(<WelcomePage />, { at: paths.welcome, routes })
    screen.getByRole('link', { name: 'Continue to log in' }).focus()
    await userEvent.keyboard(' ')
    expect(await screen.findByText('Log in page')).toBeInTheDocument()
  })

  it('skips straight to log in once seen', async () => {
    introStorage.markSeen()
    renderPage(<WelcomePage />, { at: paths.welcome, routes })
    expect(await screen.findByText('Log in page')).toBeInTheDocument()
  })

  it('sends a signed-in returning visitor home', async () => {
    introStorage.markSeen()
    renderPage(<WelcomePage />, { at: paths.welcome, routes, auth: authAs(person) })
    expect(await screen.findByText('Home page')).toBeInTheDocument()
  })
})
