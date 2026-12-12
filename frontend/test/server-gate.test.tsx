import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ServerGate } from '../src/components/ServerGate'

const respond = (ok: boolean) => Promise.resolve(new Response('{}', { status: ok ? 200 : 503 }))

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('ServerGate', () => {
  it('opens the app straight away when the server is awake', async () => {
    vi.stubGlobal('fetch', vi.fn(() => respond(true)))
    render(<ServerGate><p>the app</p></ServerGate>)
    expect(await screen.findByText('the app')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/health$/), expect.objectContaining({ cache: 'no-store' }))
  })

  it('explains the wait while the server wakes, then opens the app by itself', async () => {
    vi.useFakeTimers()
    let awake = false
    vi.stubGlobal('fetch', vi.fn(() => (awake ? respond(true) : Promise.reject(new TypeError('Failed to fetch')))))
    render(<ServerGate><p>the app</p></ServerGate>)

    await act(async () => vi.advanceTimersByTimeAsync(1500))
    expect(screen.getByRole('heading', { name: /waking up/i })).toBeInTheDocument()
    expect(screen.queryByText('the app')).toBeNull()

    awake = true
    await act(async () => vi.advanceTimersByTimeAsync(3500))
    expect(screen.getByText('the app')).toBeInTheDocument()
  })

  it('offers a retry if the server never answers', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', vi.fn(() => respond(false)))
    render(<ServerGate><p>the app</p></ServerGate>)
    await act(async () => vi.advanceTimersByTimeAsync(125_000))
    expect(screen.getByRole('heading', { name: /can.t reach/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument()
  })
})
