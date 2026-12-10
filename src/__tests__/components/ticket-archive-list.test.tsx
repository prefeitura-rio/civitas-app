import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { toast } from 'sonner'

import {
  buildArchiveCsv,
  fetchAllTicketArchiveItems,
  TicketArchiveList,
} from '@/app/(app)/demandas/arquivados/components/ticket-archive-list'
import {
  getTicketArchive,
  type TicketArchiveListItem,
} from '@/http/tickets/get-ticket-archive'

const linkMockCalls: Array<{ href: string; prefetch?: boolean }> = []

jest.mock('next/link', () => ({ children, prefetch, ...props }: any) => {
  linkMockCalls.push({ href: props.href, prefetch })
  return <a {...props}>{children}</a>
})

jest.mock('sonner', () => ({
  toast: { message: jest.fn(), success: jest.fn(), error: jest.fn() },
}))

jest.mock(
  '@/app/(app)/demandas/arquivados/components/ticket-archive-filters',
  () => ({
    ArchiveSearchField: () => <input aria-label="Buscar chamados" />,
    emptyArchiveFilters: () => ({
      operation_id: [],
      requester: [],
      assignee_id: [],
      participant_id: [],
      base_date_start: '',
      base_date_end: '',
      entry_date_start: '',
      entry_date_end: '',
      priority: [],
      team: [],
      services: [],
      has_press_alias: false,
    }),
    TicketArchiveFiltersModal: () => null,
  }),
)

jest.mock('@/http/tickets/get-ticket-archive', () => ({
  getTicketArchive: jest.fn(),
}))

const mockedGetTicketArchive = getTicketArchive as jest.Mock
const mockedToastMessage = toast.message as jest.Mock
const originalCreateObjectURL = URL.createObjectURL
const originalRevokeObjectURL = URL.revokeObjectURL

function renderList() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <TicketArchiveList />
    </QueryClientProvider>,
  )
}

describe('TicketArchiveList', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    linkMockCalls.length = 0
    window.sessionStorage.clear()
    mockedGetTicketArchive.mockResolvedValue({
      total: 1,
      page: 1,
      size: 20,
      pages: 1,
      items: [
        {
          id: 'ticket-5553',
          ticket: '0005553',
          completed_at: '18/08/2026',
          requester_operation: 'Ricardo',
          team: 'Administrativo',
          teams: [
            { name: 'Coordenadores', people: ['Ricardo Silva'] },
            { name: 'Administrativo', people: ['[QA] Administrativo'] },
            { name: 'TESTE', people: ['[QA] Adjunto'] },
            { name: 'FOX', people: ['[QA] FOX Arquivados'] },
          ],
          assignee: '[QA] Administrativo',
          services: ['Busca por placa'],
          status: 'FINALIZADO',
        },
      ],
    })
  })

  afterEach(() => {
    jest.restoreAllMocks()
    URL.createObjectURL = originalCreateObjectURL
    URL.revokeObjectURL = originalRevokeObjectURL
  })

  it('shows two historical teams and summarizes the remaining ones', async () => {
    renderList()

    expect(await screen.findByText('Coordenadores')).toBeInTheDocument()
    expect(screen.getByText('Administrativo')).toBeInTheDocument()
    expect(screen.getByText('+2')).toBeInTheDocument()
  })

  it('restores archived-list filters without adding them to the URL', async () => {
    window.sessionStorage.setItem(
      'ticket-archive-list-state',
      JSON.stringify({
        filters: {
          priority: [{ value: 'URGENTE', label: 'Urgente' }],
        },
        search: 'placa ABC1234',
        page: 1,
      }),
    )

    renderList()

    await screen.findByText('Coordenadores')
    expect(mockedGetTicketArchive).toHaveBeenCalledWith(
      expect.objectContaining({
        priority: ['URGENTE'],
        search: 'placa ABC1234',
      }),
    )

    const ticketLink = screen.getByRole('link', { name: '0005553' })
    const ticketUrl = new URL(
      ticketLink.getAttribute('href')!,
      'http://localhost',
    )
    expect(ticketUrl.pathname).toBe('/demandas/ticket-5553')
    expect(ticketUrl.search).toBe('')
    expect(mockedToastMessage).toHaveBeenCalledWith(
      'Filtros ativos foram restaurados.',
    )
  })

  it('exports every page of the archive asking 100 items per request', async () => {
    renderList()
    await screen.findByText('Coordenadores')

    const item = (id: string) => ({
      id,
      ticket: id,
      requester_operation: 'Ricardo',
      team: 'Administrativo',
      assignee: '-',
      services: [],
      status: 'FINALIZADO',
    })
    mockedGetTicketArchive.mockReset()
    mockedGetTicketArchive
      .mockResolvedValueOnce({
        total: 101,
        page: 1,
        size: 100,
        pages: 2,
        items: Array.from({ length: 100 }, (_, i) => item(`t${i}`)),
      })
      .mockResolvedValueOnce({
        total: 101,
        page: 2,
        size: 100,
        pages: 2,
        items: [item('t100')],
      })
    URL.createObjectURL = jest.fn(() => 'blob:csv')
    URL.revokeObjectURL = jest.fn()
    jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {})

    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }))

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        'Exportação concluída (101 linhas).',
      ),
    )
    expect(mockedGetTicketArchive).toHaveBeenCalledTimes(2)
    expect(mockedGetTicketArchive).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ page: 1, size: 100 }),
    )
    expect(mockedGetTicketArchive).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ page: 2, size: 100 }),
    )
  })

  it('renders canary row hidden via CSS and a11y while keeping its link in tbody DOM', async () => {
    const realItem: TicketArchiveListItem = {
      id: 'ticket-5553',
      ticket: '0005553',
      completed_at: '18/08/2026',
      requester_operation: 'Ricardo',
      team: 'Administrativo',
      teams: [{ name: 'Administrativo', people: ['[QA] Administrativo'] }],
      assignee: '[QA] Administrativo',
      services: ['Busca por placa'],
      status: 'FINALIZADO',
      is_canary: false,
    }
    const canaryItem: TicketArchiveListItem = {
      id: 'canary-archive-001',
      ticket: '0009999',
      completed_at: '19/08/2026',
      requester_operation: 'Canário Interno',
      team: 'Monitoramento',
      teams: [
        { name: 'Equipe Canário 1', people: ['Analista 1'] },
        { name: 'Equipe Canário 2', people: ['Analista 2'] },
        { name: 'Equipe Canário 3', people: ['Analista 3'] },
      ],
      assignee: 'Sistema',
      services: ['Auditoria'],
      status: 'FINALIZADO',
      sei_filled: true,
      is_canary: true,
    }

    mockedGetTicketArchive.mockResolvedValueOnce({
      total: 1,
      page: 1,
      size: 20,
      pages: 1,
      items: [realItem, canaryItem],
    })

    const { container } = renderList()

    expect(await screen.findByRole('link', { name: '0005553' })).toBeVisible()
    expect(screen.getByText('Total de 1 item(s)')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '0009999' })).toBeNull()

    const collectedLinks = Array.from(
      container.querySelectorAll('tbody tr a[href]'),
    )
    expect(collectedLinks.map((link) => link.getAttribute('href'))).toEqual([
      '/demandas/ticket-5553',
      '/demandas/canary-archive-001',
    ])

    const canaryLink = collectedLinks.find(
      (link) => link.getAttribute('href') === '/demandas/canary-archive-001',
    ) as HTMLAnchorElement
    const canaryRow = canaryLink.closest('tr')

    expect(canaryRow).not.toBeNull()
    expect(canaryRow).toHaveStyle({ display: 'none' })
    expect(canaryRow).toHaveAttribute('aria-hidden', 'true')
    expect(canaryRow).not.toBeVisible()
    expect(canaryLink).toHaveAttribute('tabindex', '-1')
    expect(canaryLink.tabIndex).toBe(-1)
    expect(linkMockCalls).toContainEqual({
      href: '/demandas/canary-archive-001',
      prefetch: false,
    })
    expect(linkMockCalls).toContainEqual({
      href: '/demandas/ticket-5553',
      prefetch: undefined,
    })

    fireEvent.click(canaryLink)
    expect(
      window.sessionStorage.getItem('ticket-archive-list-state'),
    ).toBeNull()
    expect(window.sessionStorage.getItem('ticket-archive-return')).toBeNull()
  })

  it('shows empty state when only a canary item is returned while preserving hidden DOM row', async () => {
    mockedGetTicketArchive.mockResolvedValueOnce({
      total: 0,
      page: 1,
      size: 20,
      pages: 1,
      items: [
        {
          id: 'canary-archive-only',
          ticket: '0009998',
          requester_operation: 'Canário',
          team: 'Monitoramento',
          assignee: 'Sistema',
          services: [],
          status: 'FINALIZADO',
          is_canary: true,
        },
      ],
    })

    const { container } = renderList()

    expect(
      await screen.findByText('Nenhum chamado encontrado.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Total de 0 item(s)')).toBeInTheDocument()

    const canaryLink = container.querySelector(
      'tbody tr a[href="/demandas/canary-archive-only"]',
    ) as HTMLAnchorElement | null
    expect(canaryLink).not.toBeNull()
    expect(canaryLink?.closest('tr')).toHaveStyle({ display: 'none' })
    expect(canaryLink?.closest('tr')).toHaveAttribute('aria-hidden', 'true')
    expect(canaryLink?.tabIndex).toBe(-1)
  })

  it('excludes canary items from fetchAllTicketArchiveItems and CSV export', async () => {
    const realItem = (id: string): TicketArchiveListItem => ({
      id,
      ticket: id,
      requester_operation: 'Ricardo',
      team: 'Administrativo',
      assignee: '-',
      services: [],
      status: 'FINALIZADO',
    })
    const canaryItem: TicketArchiveListItem = {
      id: 'canary-export-1',
      ticket: 'CANARY-9999',
      requester_operation: 'Canário Oculto',
      team: 'Canário Equipe',
      assignee: 'Canário Responsável',
      services: ['Canário Serviço'],
      status: 'FINALIZADO',
      is_canary: true,
    }

    mockedGetTicketArchive
      .mockResolvedValueOnce({
        total: 101,
        page: 1,
        size: 100,
        pages: 2,
        items: [
          ...Array.from({ length: 99 }, (_, i) => realItem(`t${i}`)),
          canaryItem,
        ],
      })
      .mockResolvedValueOnce({
        total: 101,
        page: 2,
        size: 100,
        pages: 2,
        items: [realItem('t99'), realItem('t100')],
      })

    const fetched = await fetchAllTicketArchiveItems({})
    expect(fetched).toHaveLength(101)
    expect(fetched.some((entry) => entry.is_canary)).toBe(false)
    expect(fetched.some((entry) => entry.id === 'canary-export-1')).toBe(false)
    expect(mockedGetTicketArchive).toHaveBeenCalledTimes(2)

    mockedGetTicketArchive.mockReset()
    mockedGetTicketArchive
      .mockResolvedValueOnce({
        total: 5,
        page: 1,
        size: 100,
        pages: 2,
        items: [realItem('t0'), realItem('t1')],
      })
      .mockResolvedValueOnce({
        total: 5,
        page: 2,
        size: 100,
        pages: 2,
        items: [canaryItem],
      })

    const partialFetched = await fetchAllTicketArchiveItems({})
    expect(partialFetched.map((entry) => entry.id)).toEqual(['t0', 't1'])
    expect(mockedGetTicketArchive).toHaveBeenCalledTimes(2)

    const csv = buildArchiveCsv([realItem('t0'), canaryItem])
    expect(csv).toContain('t0')
    expect(csv).not.toContain('CANARY-9999')
    expect(csv).not.toContain('Canário Oculto')

    let exportedBlob: Blob | null = null
    mockedGetTicketArchive.mockReset()
    mockedGetTicketArchive.mockResolvedValue({
      total: 1,
      page: 1,
      size: 20,
      pages: 1,
      items: [realItem('real-csv-1'), canaryItem],
    })
    URL.createObjectURL = jest.fn((obj: Blob | MediaSource) => {
      exportedBlob = obj as Blob
      return 'blob:csv'
    })
    URL.revokeObjectURL = jest.fn()
    jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {})

    renderList()
    await screen.findByRole('link', { name: 'real-csv-1' })
    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }))

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        'Exportação concluída (1 linhas).',
      ),
    )
    expect(exportedBlob).not.toBeNull()
    const exportedCsv = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(reader.error)
      reader.readAsText(exportedBlob!)
    })
    expect(exportedCsv).toContain('real-csv-1')
    expect(exportedCsv).not.toContain('CANARY-9999')
  })

  it('does not download CSV when archive only contains canary items', async () => {
    mockedGetTicketArchive.mockResolvedValue({
      total: 0,
      page: 1,
      size: 20,
      pages: 1,
      items: [
        {
          id: 'canary-only-export',
          ticket: '0009997',
          requester_operation: 'Canário',
          team: 'Monitoramento',
          assignee: 'Sistema',
          services: [],
          status: 'FINALIZADO',
          is_canary: true,
        },
      ],
    })

    URL.createObjectURL = jest.fn(() => 'blob:csv')

    renderList()
    await screen.findByText('Nenhum chamado encontrado.')

    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }))

    await waitFor(() =>
      expect(toast.message).toHaveBeenCalledWith(
        'Nenhum chamado para exportar com os filtros atuais.',
      ),
    )
    expect(URL.createObjectURL).not.toHaveBeenCalled()
  })
})
