import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'

import { Sidebar } from '@/app/(app)/components/sidebar'
import {
  type Category,
  type Module,
  sidebarItems,
  type SidebarModule,
} from '@/app/(app)/components/sidebar/components/constants'
import { filterChamadosSidebarModules } from '@/app/(app)/components/sidebar/components/filter-chamados-sidebar-modules'
import { DeveloperRoleGate } from '@/app/(app)/configuracoes/termo-de-uso/components/developer-role-gate'
import ConfiguracoesTermoDeUsoLayout from '@/app/(app)/configuracoes/termo-de-uso/layout'
import { useProfile } from '@/hooks/useQueries/useProfile'
import { useResolvedTicketModulePermissions } from '@/hooks/useQueries/useResolvedTicketModulePermissions'
import {
  TICKET_MODULE_PERMISSIONS_COOKIE,
  type TicketModulePermissionsMeOut,
} from '@/http/tickets/ticket-module-permissions-me'

const mockReplace = jest.fn()
const mockRedirect = jest.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`)
})
const mockCookieGet = jest.fn()

jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
  redirect: (url: string) => mockRedirect(url),
}))

jest.mock('next/headers', () => ({
  cookies: () => ({
    get: mockCookieGet,
  }),
}))

jest.mock('@/hooks/useQueries/useProfile', () => ({
  useProfile: jest.fn(),
}))

jest.mock('@/hooks/useQueries/useResolvedTicketModulePermissions', () => ({
  useResolvedTicketModulePermissions: jest.fn(),
}))

jest.mock('@/hooks/useQueries/useEmailNaoLidosCount', () => ({
  useEmailNaoLidosCount: jest.fn(() => ({ data: undefined })),
}))

function renderWithQueryClient(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

function makePermissions(
  role: TicketModulePermissionsMeOut['role'],
): TicketModulePermissionsMeOut {
  return { role, screens: [] }
}

const settingsCategory = sidebarItems.find(
  (item): item is Category =>
    'modules' in item && item.title === 'Configurações',
) as Category

beforeEach(() => {
  jest.clearAllMocks()
  ;(useProfile as jest.Mock).mockReturnValue({
    data: { id: 'u1', username: 'devuser' },
    isLoading: false,
    isError: false,
  })
  ;(useResolvedTicketModulePermissions as jest.Mock).mockReturnValue({
    permissions: makePermissions(null),
    resolved: true,
  })
})

describe('filterChamadosSidebarModules — developerOnly', () => {
  const devModules: SidebarModule[] = [
    {
      icon: 'Rss',
      title: 'Item Público',
      path: '/publico',
    },
    {
      icon: 'FileText',
      title: 'Item Desenvolvedor',
      path: '/dev-only',
      developerOnly: true,
    },
    {
      icon: 'Settings',
      title: 'Grupo Desenvolvedor',
      developerOnly: true,
      children: [
        {
          icon: 'FileText',
          title: 'Subitem',
          path: '/dev-only/sub',
        },
      ],
    },
    {
      icon: 'Layers',
      title: 'Grupo Misto',
      children: [
        {
          icon: 'Rss',
          title: 'Filho Comum',
          path: '/misto/comum',
        },
        {
          icon: 'FileText',
          title: 'Filho Desenvolvedor',
          path: '/misto/dev',
          developerOnly: true,
        },
      ],
    },
  ]

  it('oculta itens developerOnly quando permissionsResolved é false', () => {
    const visible = filterChamadosSidebarModules(devModules, undefined, false)
    expect(visible.map((m) => m.title)).toEqual(['Item Público', 'Grupo Misto'])
    const mixed = visible[1] as Extract<SidebarModule, { children: Module[] }>
    expect(mixed.children.map((c) => c.title)).toEqual(['Filho Comum'])
  })

  it('oculta itens developerOnly quando role é null', () => {
    const visible = filterChamadosSidebarModules(
      devModules,
      makePermissions(null),
      true,
    )
    expect(visible.map((m) => m.title)).toEqual(['Item Público', 'Grupo Misto'])
  })

  it('oculta itens developerOnly quando role é Coordenador', () => {
    const visible = filterChamadosSidebarModules(
      devModules,
      makePermissions('Coordenador'),
      true,
    )
    expect(visible.map((m) => m.title)).toEqual(['Item Público', 'Grupo Misto'])
  })

  it('exibe itens developerOnly apenas quando permissionsResolved é true e role é Desenvolvedor', () => {
    const visible = filterChamadosSidebarModules(
      devModules,
      makePermissions('Desenvolvedor'),
      true,
    )
    expect(visible.map((m) => m.title)).toEqual([
      'Item Público',
      'Item Desenvolvedor',
      'Grupo Desenvolvedor',
      'Grupo Misto',
    ])
    const mixed = visible[3] as Extract<SidebarModule, { children: Module[] }>
    expect(mixed.children.map((c) => c.title)).toEqual([
      'Filho Comum',
      'Filho Desenvolvedor',
    ])
  })

  it('configura Termo de Uso em Configurações como developerOnly', () => {
    const forCoordinator = filterChamadosSidebarModules(
      settingsCategory.modules,
      makePermissions('Coordenador'),
      true,
    )
    expect(forCoordinator.map((m) => m.title)).not.toContain('Termo de Uso')

    const forDeveloper = filterChamadosSidebarModules(
      settingsCategory.modules,
      makePermissions('Desenvolvedor'),
      true,
    )
    const termsEntry = forDeveloper.find(
      (m) => m.title === 'Termo de Uso',
    ) as Module
    expect(termsEntry).toBeDefined()
    expect(termsEntry.path).toBe('/configuracoes/termo-de-uso')
    expect(termsEntry.developerOnly).toBe(true)
  })
})

describe('Sidebar — link Termo de Uso pós-aceite', () => {
  it('renderiza o link "Termo de Uso" (/termo-de-uso) abaixo de "Novidades" quando hasActiveTerms={true}', () => {
    renderWithQueryClient(
      <Sidebar initialTicketModulePermissions={null} hasActiveTerms={true} />,
    )

    const novidadesLink = screen.getByRole('link', { name: 'Novidades' })
    const termsLink = screen.getByRole('link', { name: 'Termo de Uso' })

    expect(termsLink).toHaveAttribute('href', '/termo-de-uso')
    expect(
      novidadesLink.compareDocumentPosition(termsLink) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('não renderiza o link "Termo de Uso" quando hasActiveTerms={false}', () => {
    renderWithQueryClient(
      <Sidebar initialTicketModulePermissions={null} hasActiveTerms={false} />,
    )

    expect(screen.getByRole('link', { name: 'Novidades' })).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Termo de Uso' }),
    ).not.toBeInTheDocument()
  })
})

describe('DeveloperRoleGate', () => {
  it('exibe Spinner enquanto resolved é false', () => {
    ;(useResolvedTicketModulePermissions as jest.Mock).mockReturnValue({
      permissions: undefined,
      resolved: false,
    })

    const { container } = render(
      <DeveloperRoleGate initialTicketModulePermissions={null}>
        <div>Conteúdo restrito</div>
      </DeveloperRoleGate>,
    )

    expect(container.querySelector('.animate-spin')).toBeInTheDocument()
    expect(screen.queryByText('Conteúdo restrito')).not.toBeInTheDocument()
    expect(mockReplace).not.toHaveBeenCalled()
  })

  it('chama router.replace("/forbidden") quando resolved é true e role !== "Desenvolvedor"', () => {
    ;(useResolvedTicketModulePermissions as jest.Mock).mockReturnValue({
      permissions: makePermissions('Coordenador'),
      resolved: true,
    })

    const { container } = render(
      <DeveloperRoleGate initialTicketModulePermissions={null}>
        <div>Conteúdo restrito</div>
      </DeveloperRoleGate>,
    )

    expect(mockReplace).toHaveBeenCalledWith('/forbidden')
    expect(screen.queryByText('Conteúdo restrito')).not.toBeInTheDocument()
    expect(container.firstChild).toBeNull()
  })

  it('renderiza children quando resolved é true e role === "Desenvolvedor"', () => {
    ;(useResolvedTicketModulePermissions as jest.Mock).mockReturnValue({
      permissions: makePermissions('Desenvolvedor'),
      resolved: true,
    })

    render(
      <DeveloperRoleGate
        initialTicketModulePermissions={makePermissions('Desenvolvedor')}
      >
        <div>Conteúdo restrito</div>
      </DeveloperRoleGate>,
    )

    expect(mockReplace).not.toHaveBeenCalled()
    expect(screen.getByText('Conteúdo restrito')).toBeInTheDocument()
  })
})

describe('ConfiguracoesTermoDeUsoLayout (SSR)', () => {
  it('redireciona para /forbidden imediatamente quando o cookie tem role !== Desenvolvedor', () => {
    mockCookieGet.mockImplementation((name: string) =>
      name === TICKET_MODULE_PERMISSIONS_COOKIE
        ? { value: JSON.stringify(makePermissions('Coordenador')) }
        : undefined,
    )

    expect(() =>
      ConfiguracoesTermoDeUsoLayout({ children: <div>Admin</div> }),
    ).toThrow('NEXT_REDIRECT:/forbidden')
    expect(mockRedirect).toHaveBeenCalledWith('/forbidden')
  })

  it('não redireciona no servidor quando o cookie tem role === Desenvolvedor', () => {
    const devPerms = makePermissions('Desenvolvedor')
    mockCookieGet.mockImplementation((name: string) =>
      name === TICKET_MODULE_PERMISSIONS_COOKIE
        ? { value: JSON.stringify(devPerms) }
        : undefined,
    )
    ;(useResolvedTicketModulePermissions as jest.Mock).mockReturnValue({
      permissions: devPerms,
      resolved: true,
    })

    const element = ConfiguracoesTermoDeUsoLayout({
      children: <div>Admin</div>,
    })
    render(element)

    expect(mockRedirect).not.toHaveBeenCalled()
    expect(screen.getByText('Admin')).toBeInTheDocument()
  })
})
