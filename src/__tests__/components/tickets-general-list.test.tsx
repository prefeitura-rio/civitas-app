import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { toast } from 'sonner'

import {
  buildDashboardCsv,
  collectDashboardExportRows,
  TicketsGeneralList,
} from '@/app/(app)/demandas/list/tickets-general-list'
import {
  getTicketsDashboard,
  type TicketDashboardItem,
  type TicketDashboardResponse,
} from '@/http/tickets/get-tickets-dashboard'

const linkMockCalls: Array<{ href: string; prefetch?: boolean }> = []

jest.mock('next/link', () => ({ children, prefetch, ...props }: any) => {
  linkMockCalls.push({ href: props.href, prefetch })
  return <a {...props}>{children}</a>
})

jest.mock('sonner', () => ({
  toast: { message: jest.fn(), success: jest.fn(), error: jest.fn() },
}))

jest.mock('@/http/teams/get-teams', () => ({
  getTeamsList: jest.fn().mockResolvedValue({ data: [] }),
}))

jest.mock('@/http/tickets/get-tickets-dashboard', () => ({
  getTicketsDashboard: jest.fn(),
}))

const mockedGetTicketsDashboard = getTicketsDashboard as jest.Mock
const originalCreateObjectURL = URL.createObjectURL
const originalRevokeObjectURL = URL.revokeObjectURL

function renderGeneralList() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <TicketsGeneralList />
    </QueryClientProvider>,
  )
}

function makeDashboardItem(
  overrides: Partial<TicketDashboardItem> & { id: string; ticket: string },
): TicketDashboardItem {
  return {
    internal_number: 100,
    created_at: '10/09/2026',
    status: 'PENDENTE',
    requester_operation: 'Operação Centro',
    team: 'Equipe Alpha',
    assignee: 'Analista Real',
    priority: 'ROTINA',
    overdue_days: 0,
    services: [{ label: 'Busca por placa' }],
    ...overrides,
  }
}

describe('TicketsGeneralList canary handling', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    linkMockCalls.length = 0
  })

  afterEach(() => {
    jest.restoreAllMocks()
    URL.createObjectURL = originalCreateObjectURL
    URL.revokeObjectURL = originalRevokeObjectURL
  })

  it('renders canary row hidden via CSS and a11y in tbody while preserving real counts', async () => {
    const realPending = makeDashboardItem({
      id: 'ticket-real-1',
      internal_number: 101,
      ticket: '0000101',
    })
    const canaryPending = makeDashboardItem({
      id: 'canary-dash-1',
      internal_number: 9991,
      ticket: '0009991',
      requester_operation: 'Canário Demandante',
      assignee: 'Canário Responsável',
      ticket_type_name: 'Levantamento Prévio',
      is_canary: true,
    })
    const realBlocked = makeDashboardItem({
      id: 'ticket-real-2',
      internal_number: 102,
      ticket: '0000102',
      status: 'BLOQUEADO',
    })
    const canaryRestricted = makeDashboardItem({
      id: 'canary-restricted-1',
      internal_number: 9992,
      ticket: '0009992',
      status: 'RESTRITO',
      is_canary: true,
    })

    const dashboardPayload: TicketDashboardResponse = {
      pending: { total: 1, items: [realPending, canaryPending] },
      restricted: { total: 0, items: [canaryRestricted] },
      awaiting_adjunct_review: null,
      awaiting_administrative_review: null,
      blocked: { total: 1, items: [realBlocked] },
      open: 2,
      urgent: { total: 3, items: [realPending] },
      overdue: { total: 4, items: [] },
      total: 2,
      period_days: 30,
      overdue_after_days: 7,
    }

    mockedGetTicketsDashboard.mockResolvedValue(dashboardPayload)

    const { container } = renderGeneralList()

    expect(await screen.findByRole('link', { name: '0000101' })).toBeVisible()
    expect(screen.getByRole('link', { name: '0000102' })).toBeVisible()
    expect(screen.queryByRole('link', { name: '0009991' })).toBeNull()
    expect(screen.queryByRole('link', { name: '0009992' })).toBeNull()

    const pendingHeader = screen.getByText('PENDENTE').closest('button')!
    expect(within(pendingHeader).getByText('1')).toBeInTheDocument()

    const restrictedHeader = screen.getByText('RESTRITO').closest('button')!
    expect(within(restrictedHeader).getByText('0')).toBeInTheDocument()

    const openCard = screen.getByText('Em aberto').closest('div')!
    expect(within(openCard).getByText('2')).toBeInTheDocument()

    const urgentCard = screen.getByText('Urgentes').closest('div')!
    expect(within(urgentCard).getByText('3')).toBeInTheDocument()

    const overdueCard = screen.getByText('Em atraso').closest('div')!
    expect(within(overdueCard).getByText('4')).toBeInTheDocument()

    const blockedCard = screen.getByText('Bloqueados').closest('div')!
    expect(within(blockedCard).getByText('1')).toBeInTheDocument()

    const collectedLinks = Array.from(
      container.querySelectorAll('tbody tr a[href]'),
    )
    expect(collectedLinks.map((link) => link.getAttribute('href'))).toEqual([
      '/demandas/ticket-real-1',
      '/demandas/canary-dash-1',
      '/demandas/canary-restricted-1',
      '/demandas/ticket-real-2',
    ])

    for (const canaryHref of [
      '/demandas/canary-dash-1',
      '/demandas/canary-restricted-1',
    ]) {
      const canaryLink = collectedLinks.find(
        (link) => link.getAttribute('href') === canaryHref,
      ) as HTMLAnchorElement
      const canaryRow = canaryLink.closest('tr')

      expect(canaryRow).not.toBeNull()
      expect(canaryRow).toHaveStyle({ display: 'none' })
      expect(canaryRow).toHaveAttribute('aria-hidden', 'true')
      expect(canaryRow).not.toBeVisible()
      expect(canaryLink).toHaveAttribute('tabindex', '-1')
      expect(canaryLink.tabIndex).toBe(-1)
      expect(linkMockCalls).toContainEqual({
        href: canaryHref,
        prefetch: false,
      })
    }

    expect(linkMockCalls).toContainEqual({
      href: '/demandas/ticket-real-1',
      prefetch: undefined,
    })
  })

  it('excludes canary items from dashboard CSV collection and export', async () => {
    const realPending = makeDashboardItem({
      id: 'ticket-real-1',
      internal_number: 101,
      ticket: '0000101',
    })
    const canaryPending = makeDashboardItem({
      id: 'canary-dash-1',
      internal_number: 9991,
      ticket: '0009991',
      requester_operation: 'Canário Demandante',
      is_canary: true,
    })
    const realBlocked = makeDashboardItem({
      id: 'ticket-real-2',
      internal_number: 102,
      ticket: '0000102',
      status: 'BLOQUEADO',
    })

    const dashboardPayload: TicketDashboardResponse = {
      pending: { total: 1, items: [realPending, canaryPending] },
      restricted: null,
      awaiting_adjunct_review: null,
      awaiting_administrative_review: null,
      blocked: { total: 1, items: [realBlocked] },
      open: 2,
      urgent: { total: 0, items: [] },
      overdue: { total: 0, items: [] },
      total: 2,
      period_days: 30,
      overdue_after_days: 7,
    }

    const exportRows = collectDashboardExportRows(dashboardPayload)
    expect(exportRows.map((row) => row.id)).toEqual([
      'ticket-real-1',
      'ticket-real-2',
    ])

    const directCsv = buildDashboardCsv([realPending, canaryPending])
    expect(directCsv).toContain('0000101')
    expect(directCsv).not.toContain('0009991')
    expect(directCsv).not.toContain('Canário Demandante')

    let exportedBlob: Blob | null = null
    mockedGetTicketsDashboard.mockResolvedValue(dashboardPayload)
    URL.createObjectURL = jest.fn((obj: Blob | MediaSource) => {
      exportedBlob = obj as Blob
      return 'blob:csv'
    })
    URL.revokeObjectURL = jest.fn()
    jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {})

    renderGeneralList()
    await screen.findByRole('link', { name: '0000101' })

    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }))

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        'Exportação concluída (2 linhas).',
      ),
    )
    expect(exportedBlob).not.toBeNull()
    const exportedCsv = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(reader.error)
      reader.readAsText(exportedBlob!)
    })
    expect(exportedCsv).toContain('0000101')
    expect(exportedCsv).toContain('0000102')
    expect(exportedCsv).not.toContain('0009991')
  })

  it('does not download CSV when dashboard only contains canary items', async () => {
    const canaryOnly = makeDashboardItem({
      id: 'canary-only-1',
      internal_number: 9993,
      ticket: '0009993',
      is_canary: true,
    })

    mockedGetTicketsDashboard.mockResolvedValue({
      pending: { total: 0, items: [canaryOnly] },
      restricted: null,
      awaiting_adjunct_review: null,
      awaiting_administrative_review: null,
      blocked: null,
      open: 0,
      urgent: { total: 0, items: [] },
      overdue: { total: 0, items: [] },
      total: 0,
      period_days: 30,
      overdue_after_days: 7,
    } satisfies TicketDashboardResponse)

    URL.createObjectURL = jest.fn(() => 'blob:csv')

    renderGeneralList()
    await waitFor(() => expect(mockedGetTicketsDashboard).toHaveBeenCalled())
    await waitFor(() =>
      expect(screen.queryByText('Carregando dashboard...')).toBeNull(),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }))

    await waitFor(() =>
      expect(toast.message).toHaveBeenCalledWith(
        'Nenhum chamado para exportar com os filtros atuais.',
      ),
    )
    expect(URL.createObjectURL).not.toHaveBeenCalled()
  })
})
