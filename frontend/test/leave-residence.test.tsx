import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import MyReportsPage from '../src/pages/MyReportsPage'
import { paths } from '../src/routes/paths'
import { authAs, membershipAs, person, renderPage } from './render'

function conflict(code: string) {
  const config = { headers: new AxiosHeaders() }
  const response = { status: 409, data: { message: 'No', details: { code } }, statusText: '', headers: {}, config } as AxiosResponse
  return new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, response)
}

const session = { user: person, membership: null, pendingRequest: null }
const residence = vi.hoisted(() => ({ leave: vi.fn(), close: vi.fn() }))
const reports = vi.hoisted(() => ({ list: vi.fn(async () => ({ items: [], page: 1, limit: 20, total: 0, totalPages: 0 })), remove: vi.fn() }))

vi.mock('../src/services', () => ({ currentResidenceService: residence, reportService: reports }))
vi.mock('../src/context/ToastProvider', () => ({ useToast: () => () => {}, ToastProvider: ({ children }: { children: ReactNode }) => children }))

const routes = [{ path: paths.residenceStart, element: <h1>Start page</h1> }]

beforeEach(() => vi.clearAllMocks())

function openAsOwner(applySession = vi.fn()) {
  renderPage(<MyReportsPage />, { at: paths.account, routes, auth: authAs(person, membershipAs('owner'), { applySession }) })
  return applySession
}

describe('owner leaving', () => {
  it('asks to hand over first when others live there', async () => {
    residence.leave.mockRejectedValueOnce(conflict('TRANSFER_FIRST'))
    openAsOwner()
    await userEvent.click(await screen.findByRole('button', { name: /leave residence/i }))
    const sheet = await screen.findByRole('dialog')
    expect(within(sheet).getByText(/make someone else the owner/i)).toBeInTheDocument()
    expect(residence.close).not.toHaveBeenCalled()
  })

  it('closes the residence when the owner is the only resident and types its name', async () => {
    residence.leave.mockRejectedValueOnce(conflict('ONLY_RESIDENT'))
    residence.close.mockResolvedValueOnce(session)
    const applySession = openAsOwner()
    await userEvent.click(await screen.findByRole('button', { name: /leave residence/i }))
    const sheet = await screen.findByRole('dialog')
    const confirm = within(sheet).getByRole('button', { name: 'Close and leave' })
    expect(confirm).toBeDisabled()
    await userEvent.type(within(sheet).getByLabelText('Residence name'), 'akuafo hall')
    await userEvent.click(confirm)
    expect(residence.close).toHaveBeenCalledWith('akuafo hall')
    expect(applySession).toHaveBeenCalledWith(session)
    expect(await screen.findByText('Start page')).toBeInTheDocument()
  })
})
