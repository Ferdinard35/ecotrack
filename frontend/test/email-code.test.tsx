import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import RegisterPage from '../src/pages/auth/RegisterPage'
import VerifyEmailPage from '../src/pages/auth/VerifyEmailPage'
import { paths } from '../src/routes/paths'
import { authAs, person, renderPage } from './render'

afterEach(() => vi.useRealTimers())

describe('signing up', () => {
  it('sends you to enter the emailed code', async () => {
    const register = vi.fn(async (_n: string, email: string) => ({ email }))
    renderPage(<RegisterPage />, {
      at: paths.register,
      auth: authAs(null, null, { register }),
      routes: [{ path: paths.verifyEmail, element: <VerifyEmailPage /> }],
    })
    await userEvent.type(screen.getByLabelText('Full name'), 'Ama Serwaa')
    await userEvent.type(screen.getByLabelText('Email'), 'ama@test.dev')
    await userEvent.type(screen.getByLabelText('Password'), 'secret-pass-1')
    await userEvent.type(screen.getByLabelText('Confirm password'), 'secret-pass-1')
    await userEvent.click(screen.getByRole('button', { name: /create account/i }))

    expect(register).toHaveBeenCalledWith('Ama Serwaa', 'ama@test.dev', 'secret-pass-1')
    expect(await screen.findByRole('heading', { name: /check your email/i })).toBeInTheDocument()
    expect(screen.getByText('ama@test.dev')).toBeInTheDocument()
  })
})

describe('the code page', () => {
  const open = (verifyEmail = vi.fn(async () => person)) => {
    renderPage(<VerifyEmailPage />, {
      at: paths.verifyEmail,
      state: { email: 'ama@test.dev' },
      auth: authAs(null, null, { verifyEmail }),
      routes: [{ path: paths.residenceStart, element: <p>start a residence</p> }],
    })
    return verifyEmail
  }

  it('only takes 6 digits', async () => {
    const verifyEmail = open()
    const input = screen.getByLabelText('Code')
    await userEvent.type(input, '12ab34')
    expect(input).toHaveValue('1234')
    await userEvent.click(screen.getByRole('button', { name: /confirm email/i }))
    expect(screen.getByText(/enter the 6-digit code/i)).toBeInTheDocument()
    expect(verifyEmail).not.toHaveBeenCalled()
  })

  it('confirms and moves on to finding a residence', async () => {
    const verifyEmail = open()
    await userEvent.type(screen.getByLabelText('Code'), '482913')
    await userEvent.click(screen.getByRole('button', { name: /confirm email/i }))
    expect(verifyEmail).toHaveBeenCalledWith('ama@test.dev', '482913')
    expect(await screen.findByText('start a residence')).toBeInTheDocument()
  })

  it('makes you wait a minute before asking for another code', () => {
    vi.useFakeTimers()
    open()
    const resend = screen.getByRole('button', { name: /send a new code in 60s/i })
    expect(resend).toBeDisabled()
    for (let i = 0; i < 60; i++) act(() => vi.advanceTimersByTime(1000))
    const ready = screen.getByRole('button', { name: /^send a new code$/i })
    expect(ready).toBeEnabled()
  })
})
