import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import ConsoleAccountsPage from '../src/pages/console/ConsoleAccountsPage'
import { paths } from '../src/routes/paths'
import type { Account } from '../src/types'
import { authAs, platformUser, renderPage } from './render'

const accounts: Account[] = [
  {
    _id: 'a1',
    name: 'Kofi Mensah',
    email: 'kofi@test.dev',
    emailVerified: true,
    suspended: false,
    suspendedAt: null,
    createdAt: '2026-11-01T10:00:00Z',
    residence: { _id: 'r1', name: 'Akuafo Hall', role: 'owner' },
    reportCount: 3,
  },
  {
    _id: 'a2',
    name: 'Esi Quaye',
    email: 'esi@test.dev',
    emailVerified: false,
    suspended: true,
    suspendedAt: '2026-12-01T10:00:00Z',
    createdAt: '2026-11-05T10:00:00Z',
    residence: null,
    reportCount: 0,
  },
]

const service = vi.hoisted(() => ({
  accounts: vi.fn(),
  setSuspended: vi.fn(async () => ({})),
  deleteAccount: vi.fn(async () => ({ reportsRemoved: 3 })),
  confirmEmail: vi.fn(async () => ({})),
}))

vi.mock('../src/services', () => ({ consoleService: service }))
// the real provider isn't mounted in these tests
vi.mock('../src/context/ToastProvider', () => ({ useToast: () => () => {}, ToastProvider: ({ children }: { children: ReactNode }) => children }))

beforeEach(() => {
  vi.clearAllMocks()
  service.accounts.mockResolvedValue({ items: accounts, total: 2, page: 1, limit: 20, totalPages: 1 })
})

const open = () => renderPage(<ConsoleAccountsPage />, { at: paths.consoleAccounts, auth: authAs(platformUser) })
const card = async (name: string) => (await screen.findByText(name)).closest('.card') as HTMLElement

describe('accounts page', () => {
  it('confirms an email by hand, only for accounts still waiting', async () => {
    open()
    expect(within(await card('Kofi Mensah')).queryByRole('button', { name: /confirm email/i })).not.toBeInTheDocument()
    await userEvent.click(within(await card('Esi Quaye')).getByRole('button', { name: /confirm email/i }))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Confirm email' }))
    expect(service.confirmEmail).toHaveBeenCalledWith('a2')
    expect(service.accounts).toHaveBeenCalledTimes(2)
  })

  it('lists every account with its residence and state', async () => {
    open()
    const kofi = await card('Kofi Mensah')
    expect(within(kofi).getByText('Akuafo Hall')).toBeInTheDocument()
    expect(within(kofi).getByText('Owner')).toBeInTheDocument()
    const esi = await card('Esi Quaye')
    expect(within(esi).getByText('Suspended')).toBeInTheDocument()
    expect(within(esi).getByText('Email not confirmed')).toBeInTheDocument()
    expect(within(esi).getByRole('button', { name: /restore/i })).toBeInTheDocument()
  })

  it('suspends after confirming', async () => {
    open()
    await userEvent.click(within(await card('Kofi Mensah')).getByRole('button', { name: /suspend/i }))
    await userEvent.click(await screen.findByRole('button', { name: 'Suspend account' }))
    expect(service.setSuspended).toHaveBeenCalledWith('a1', true)
  })

  it('only deletes once the email is typed exactly', async () => {
    open()
    await userEvent.click(within(await card('Kofi Mensah')).getByRole('button', { name: /delete/i }))
    const confirm = await screen.findByRole('button', { name: 'Delete for good' })
    expect(confirm).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Email address'), 'kofi@test.dev')
    expect(confirm).toBeEnabled()
    await userEvent.click(confirm)
    expect(service.deleteAccount).toHaveBeenCalledWith('a1', 'kofi@test.dev')
  })

  it('never names the platform account or its role', async () => {
    open()
    await card('Kofi Mensah')
    expect(document.body.textContent).not.toMatch(/superuser|management|EcoTrack Admin/i)
  })
})
