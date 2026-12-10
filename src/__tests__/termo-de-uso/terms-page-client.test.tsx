import { createHash } from 'node:crypto'

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import React from 'react'
import { toast } from 'sonner'

import { acceptTermsAction } from '@/app/termo-de-uso/actions'
import { TermsPageClient } from '@/app/termo-de-uso/terms-page-client'
import { TICKET_MODULE_PERMISSIONS_COOKIE } from '@/http/tickets/ticket-module-permissions-me'
import type { CurrentTerms } from '@/lib/terms-of-use'
import { normalizeCanonicalMarkdown } from '@/lib/terms-of-use/canonical-markdown'
import { logout } from '@/utils/logout'

const mockReplace = jest.fn()
const mockRefresh = jest.fn()
const mockRedirect = jest.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`)
})

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: mockReplace,
    refresh: mockRefresh,
  }),
  redirect: (url: string) => mockRedirect(url),
}))

jest.mock('next/headers', () => ({
  cookies: jest.fn(),
}))

jest.mock('@/auth/session', () => ({
  AUTH_UPSTREAM_TIMEOUT_MS: 10_000,
  isTransientUpstreamStatus: jest.fn(
    (status: number) => status === 429 || status >= 500,
  ),
  getSessionCookieName: jest.fn(() => 'session'),
  isValidSession: jest.fn(),
  validateAndRefreshSession: jest.fn(),
  serializeSession: jest.fn((session: { accessToken: string }) => ({
    name: 'session',
    value: `sealed-${session.accessToken}`,
    options: { httpOnly: true, path: '/', maxAge: 3600 },
  })),
  serializeAccessToken: jest.fn((session: { accessToken: string }) => ({
    name: 'token',
    value: session.accessToken,
    options: { httpOnly: true, path: '/', maxAge: 3600 },
  })),
  clearSessionCookies: jest.fn(() => [
    {
      name: 'session',
      value: '',
      options: { httpOnly: true, path: '/', maxAge: 0 },
    },
    {
      name: 'token',
      value: '',
      options: { httpOnly: true, path: '/', maxAge: 0 },
    },
  ]),
}))

jest.mock('@/auth/persist-ticket-permissions', () => ({
  persistTicketModulePermissions: jest.fn(),
}))

jest.mock('@/lib/terms-of-use', () => ({
  ...jest.requireActual('@/lib/terms-of-use'),
  fetchCurrentTerms: jest.fn(),
}))

jest.mock('next/image', () => ({
  __esModule: true,
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => {
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    return <img {...props} />
  },
}))

jest.mock('next/link', () => ({
  __esModule: true,
  default: ({
    href,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

jest.mock('sonner', () => ({
  toast: {
    error: jest.fn(),
    warning: jest.fn(),
    success: jest.fn(),
  },
}))

jest.mock('@/app/termo-de-uso/actions', () => ({
  acceptTermsAction: jest.fn(),
}))

jest.mock('@/utils/logout', () => ({
  logout: jest.fn(),
}))

const mockAcceptTermsAction = acceptTermsAction as jest.MockedFunction<
  typeof acceptTermsAction
>
const mockLogout = logout as jest.MockedFunction<typeof logout>

const SAMPLE_MARKDOWN = [
  '## 1. Objeto',
  'Este termo regula o uso da plataforma CIVITAS.',
  '',
  '## 2. Responsabilidades',
  'O usuário compromete-se a utilizar os dados estritamente para fins institucionais.',
].join('\n')

function sha256Of(markdown: string): string {
  return createHash('sha256')
    .update(normalizeCanonicalMarkdown(markdown), 'utf8')
    .digest('hex')
}

function buildTerms(overrides: Partial<CurrentTerms> = {}): CurrentTerms {
  const markdown = overrides.content_markdown ?? SAMPLE_MARKDOWN
  return {
    id: 'term-v2',
    version: '2.0.0',
    title: 'Termo de Uso da Plataforma CIVITAS',
    subtitle: 'Condições gerais de acesso e sigilo',
    effective_label: 'Vigente a partir de 01/12/2026',
    content_markdown: markdown,
    content_sha256: overrides.content_sha256 ?? sha256Of(markdown),
    published_at: '2026-12-01T10:00:00Z',
    accepted: false,
    accepted_at: null,
    ...overrides,
  }
}

describe('TermsPageClient', () => {
  let mockClientHeight = 300
  let mockScrollHeight = 1200
  let mockScrollTop = 0

  beforeEach(() => {
    jest.clearAllMocks()
    mockClientHeight = 300
    mockScrollHeight = 1200
    mockScrollTop = 0

    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      get() {
        return this.tagName === 'MAIN' ? mockClientHeight : 0
      },
    })
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
      configurable: true,
      get() {
        return this.tagName === 'MAIN' ? mockScrollHeight : 0
      },
    })
    Object.defineProperty(HTMLElement.prototype, 'scrollTop', {
      configurable: true,
      get() {
        return this.tagName === 'MAIN' ? mockScrollTop : 0
      },
      set(value: number) {
        if (this.tagName === 'MAIN') {
          mockScrollTop = value
        }
      },
    })
    HTMLElement.prototype.scrollTo = jest.fn(function (
      this: HTMLElement,
      options?: ScrollToOptions | number,
    ) {
      if (this.tagName === 'MAIN') {
        if (typeof options === 'number') {
          mockScrollTop = options
        } else if (options && typeof options.top === 'number') {
          mockScrollTop = options.top
        }
      }
    }) as unknown as typeof HTMLElement.prototype.scrollTo
  })

  describe('acceptance mode (accepted: false)', () => {
    it('starts progress at 0% when scroll is pending and keeps checkbox and accept button disabled', async () => {
      const terms = buildTerms()
      render(<TermsPageClient terms={terms} />)

      const progressbar = screen.getByRole('progressbar', {
        name: /progresso de leitura/i,
      })
      expect(progressbar).toHaveAttribute('aria-valuenow', '0')

      const checkbox = screen.getByRole('checkbox')
      const acceptButton = screen.getByRole('button', {
        name: /aceitar e continuar/i,
      })

      await waitFor(() => {
        expect(checkbox).toBeDisabled()
        expect(acceptButton).toBeDisabled()
      })
    })

    it('unlocks progress at 100% and enables checkbox immediately for short documents that fit without scrolling', async () => {
      mockClientHeight = 600
      mockScrollHeight = 400
      mockScrollTop = 0

      const terms = buildTerms()
      render(<TermsPageClient terms={terms} />)

      const progressbar = screen.getByRole('progressbar', {
        name: /progresso de leitura/i,
      })
      const checkbox = screen.getByRole('checkbox')
      const acceptButton = screen.getByRole('button', {
        name: /aceitar e continuar/i,
      })

      await waitFor(() => {
        expect(progressbar).toHaveAttribute('aria-valuenow', '100')
        expect(checkbox).toBeEnabled()
      })
      expect(acceptButton).toBeDisabled()
    })

    it('renders destructive alert and blocks acceptance when SHA-256 integrity check fails', async () => {
      mockClientHeight = 600
      mockScrollHeight = 400

      const terms = buildTerms({
        content_sha256: '0'.repeat(64),
      })

      render(<TermsPageClient terms={terms} />)

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent(/integridade|sha-256|diverg/i)

      const checkbox = screen.getByRole('checkbox')
      const acceptButton = screen.getByRole('button', {
        name: /aceitar e continuar/i,
      })
      expect(checkbox).toBeDisabled()
      expect(acceptButton).toBeDisabled()
    })

    it('submits acceptance with termVersionId and computed sha256 after scrolling to end and redirects to /', async () => {
      const terms = buildTerms()
      const expectedHash = sha256Of(terms.content_markdown)
      mockAcceptTermsAction.mockResolvedValue({
        success: true,
        message: null,
      })

      const { container } = render(<TermsPageClient terms={terms} />)
      const scroller = container.querySelector('main') as HTMLElement
      expect(scroller).not.toBeNull()

      const checkbox = screen.getByRole('checkbox')
      const acceptButton = screen.getByRole('button', {
        name: /aceitar e continuar/i,
      })

      await waitFor(() => {
        expect(checkbox).toBeDisabled()
      })

      act(() => {
        mockScrollTop = 900
        fireEvent.scroll(scroller)
      })

      await waitFor(() => {
        expect(checkbox).toBeEnabled()
      })

      fireEvent.click(checkbox)
      expect(acceptButton).toBeEnabled()

      await act(async () => {
        fireEvent.click(acceptButton)
      })

      expect(mockAcceptTermsAction).toHaveBeenCalledWith({
        termVersionId: terms.id,
        contentSha256: expectedHash,
      })
      expect(mockReplace).toHaveBeenCalledWith('/')
      expect(mockRefresh).toHaveBeenCalled()
    })

    it('preserves outdated warning alert across router.refresh rerender until user checks new version, then clears on checkbox check', async () => {
      mockClientHeight = 600
      mockScrollHeight = 400

      const termsV1 = buildTerms({ id: 'term-v1', version: '1.0.0' })
      mockAcceptTermsAction.mockResolvedValue({
        success: false,
        code: 'outdated',
        message:
          'Uma nova versão do Termo de Uso foi publicada. Releia o documento atualizado para continuar.',
      })

      const { rerender } = render(<TermsPageClient terms={termsV1} />)

      const checkbox = screen.getByRole('checkbox')
      const acceptButton = screen.getByRole('button', {
        name: /aceitar e continuar/i,
      })

      await waitFor(() => {
        expect(checkbox).toBeEnabled()
      })

      fireEvent.click(checkbox)
      expect(checkbox).toBeChecked()

      await act(async () => {
        fireEvent.click(acceptButton)
      })

      expect(checkbox).not.toBeChecked()
      expect(toast.warning).toHaveBeenCalled()
      expect(screen.getByRole('alert')).toHaveTextContent(
        /Nova versão do Termo de Uso publicada/i,
      )
      expect(mockRefresh).toHaveBeenCalled()
      expect(mockReplace).not.toHaveBeenCalled()

      const termsV2Markdown = `${SAMPLE_MARKDOWN}\n\n## 3. Alterações\nNova cláusula.`
      const termsV2 = buildTerms({
        id: 'term-v2',
        version: '2.0.0',
        content_markdown: termsV2Markdown,
        content_sha256: sha256Of(termsV2Markdown),
      })

      rerender(<TermsPageClient terms={termsV2} />)

      expect(screen.getByRole('alert')).toHaveTextContent(
        /Nova versão do Termo de Uso publicada/i,
      )
      expect(screen.getByRole('alert')).toHaveTextContent(
        /Uma nova versão do Termo de Uso foi publicada/i,
      )

      await waitFor(() => {
        expect(screen.getByRole('checkbox')).toBeEnabled()
      })

      fireEvent.click(screen.getByRole('checkbox'))
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('calls logout() and does not redirect directly when acceptTermsAction returns unauthorized', async () => {
      mockClientHeight = 600
      mockScrollHeight = 400
      mockLogout.mockResolvedValue(undefined as never)

      const terms = buildTerms()
      mockAcceptTermsAction.mockResolvedValue({
        success: false,
        code: 'unauthorized',
        message: 'Sessão expirada. Entre novamente.',
      })

      render(<TermsPageClient terms={terms} />)

      const checkbox = screen.getByRole('checkbox')
      const acceptButton = screen.getByRole('button', {
        name: /aceitar e continuar/i,
      })

      await waitFor(() => {
        expect(checkbox).toBeEnabled()
      })

      fireEvent.click(checkbox)
      await act(async () => {
        fireEvent.click(acceptButton)
      })

      expect(toast.error).toHaveBeenCalledWith(
        'Sessão expirada. Entre novamente.',
      )
      expect(mockLogout).toHaveBeenCalledTimes(1)
      expect(mockReplace).not.toHaveBeenCalled()
    })

    it('shows destructive alert and toast when acceptTermsAction throws unexpectedly, without swallowing NEXT_REDIRECT from logout', async () => {
      mockClientHeight = 600
      mockScrollHeight = 400

      const terms = buildTerms()
      mockAcceptTermsAction.mockRejectedValueOnce(new Error('Network failure'))

      render(<TermsPageClient terms={terms} />)

      const checkbox = screen.getByRole('checkbox')
      const acceptButton = screen.getByRole('button', {
        name: /aceitar e continuar/i,
      })

      await waitFor(() => {
        expect(checkbox).toBeEnabled()
      })
      expect(screen.getByText('✓ Leitura concluída')).toBeInTheDocument()

      fireEvent.click(checkbox)
      await act(async () => {
        fireEvent.click(acceptButton)
      })

      const alert = screen.getByRole('alert')
      expect(alert).toHaveTextContent('Erro ao registrar aceite')
      expect(alert).toHaveTextContent('Não foi possível registrar o aceite.')
      expect(toast.error).toHaveBeenCalledWith(
        'Não foi possível registrar o aceite.',
      )
      expect(mockLogout).not.toHaveBeenCalled()
      expect(mockReplace).not.toHaveBeenCalled()
      expect(acceptButton).toBeEnabled()
    })

    it('redirects to / when acceptTermsAction returns not_found (404)', async () => {
      mockClientHeight = 600
      mockScrollHeight = 400

      const terms = buildTerms()
      mockAcceptTermsAction.mockResolvedValue({
        success: true,
        code: 'not_found',
        message: null,
      })

      render(<TermsPageClient terms={terms} />)

      const checkbox = screen.getByRole('checkbox')
      const acceptButton = screen.getByRole('button', {
        name: /aceitar e continuar/i,
      })

      await waitFor(() => {
        expect(checkbox).toBeEnabled()
      })

      fireEvent.click(checkbox)
      await act(async () => {
        fireEvent.click(acceptButton)
      })

      expect(mockReplace).toHaveBeenCalledWith('/')
      expect(mockRefresh).toHaveBeenCalled()
    })

    it('calls window.print() on Imprimir / PDF and logout() on Sair', async () => {
      const printSpy = jest
        .spyOn(window, 'print')
        .mockImplementation(() => undefined)
      mockLogout.mockResolvedValue(undefined as never)

      const terms = buildTerms()
      render(<TermsPageClient terms={terms} />)

      expect(screen.getByText(/v2\.0\.0/)).toBeInTheDocument()
      expect(
        screen.getAllByText(/Vigente a partir de 01\/12\/2026/).length,
      ).toBeGreaterThan(0)

      const printButton = screen.getByRole('button', {
        name: /imprimir \/ pdf/i,
      })
      fireEvent.click(printButton)
      expect(printSpy).toHaveBeenCalledTimes(1)

      const logoutButton = screen.getByRole('button', { name: /sair/i })
      await act(async () => {
        fireEvent.click(logoutButton)
      })
      expect(mockLogout).toHaveBeenCalledTimes(1)

      printSpy.mockRestore()
    })
  })

  describe('read-only mode (accepted: true)', () => {
    it('hides progress bar, checkbox, accept button, and logout, and shows pt-BR receipt badge, privacy link, print button, and app return link', async () => {
      const printSpy = jest
        .spyOn(window, 'print')
        .mockImplementation(() => undefined)

      const terms = buildTerms({
        accepted: true,
        accepted_at: '2026-12-04T17:32:10Z',
      })

      render(<TermsPageClient terms={terms} />)

      expect(
        screen.queryByRole('progressbar', { name: /progresso de leitura/i }),
      ).not.toBeInTheDocument()
      expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /aceitar e continuar/i }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /^sair$/i }),
      ).not.toBeInTheDocument()

      expect(
        screen.getByText(/Aceito em 04\/12\/2026 às 14:32/i),
      ).toBeInTheDocument()

      const privacyLink = screen.getByRole('link', {
        name: /aviso de privacidade/i,
      })
      expect(privacyLink).toHaveAttribute('href', '/privacidade')
      expect(privacyLink).toHaveAttribute('target', '_blank')

      const backLink = screen.getByRole('link', {
        name: /voltar ao aplicativo/i,
      })
      expect(backLink).toHaveAttribute('href', '/')

      const printButton = screen.getByRole('button', {
        name: /imprimir \/ pdf/i,
      })
      fireEvent.click(printButton)
      expect(printSpy).toHaveBeenCalledTimes(1)

      printSpy.mockRestore()
    })
  })

  describe('version updates & edge cases', () => {
    it('resets local scroll, progress, and checkbox when terms.id or content_sha256 changes after refresh', async () => {
      const termsV1 = buildTerms({ id: 'term-v1', version: '1.0.0' })
      const { container, rerender } = render(
        <TermsPageClient terms={termsV1} />,
      )
      const scroller = container.querySelector('main') as HTMLElement

      const checkbox = screen.getByRole('checkbox')
      act(() => {
        mockScrollTop = 900
        fireEvent.scroll(scroller)
      })

      await waitFor(() => {
        expect(checkbox).toBeEnabled()
      })
      fireEvent.click(checkbox)
      expect(checkbox).toBeChecked()

      const termsV2Markdown = `${SAMPLE_MARKDOWN}\n\n## 3. Alterações\nNova cláusula.`
      const termsV2 = buildTerms({
        id: 'term-v2',
        version: '2.0.0',
        content_markdown: termsV2Markdown,
        content_sha256: sha256Of(termsV2Markdown),
      })

      mockScrollTop = 900
      rerender(<TermsPageClient terms={termsV2} />)

      const progressbar = screen.getByRole('progressbar', {
        name: /progresso de leitura/i,
      })
      expect(mockScrollTop).toBe(0)
      expect(progressbar).toHaveAttribute('aria-valuenow', '0')
      expect(checkbox).not.toBeChecked()
      expect(checkbox).toBeDisabled()
    })

    it('handles 409 hash_mismatch with distinct integrity title, resets acceptance state, refreshes router, and preserves alert across rerender', async () => {
      mockClientHeight = 600
      mockScrollHeight = 400
      const termsV1 = buildTerms({ id: 'term-v1' })

      mockAcceptTermsAction.mockResolvedValue({
        success: false,
        code: 'hash_mismatch',
        message:
          'O conteúdo do termo foi alterado durante a verificação. Recarregue a página e leia a versão atual.',
      })

      const { rerender } = render(<TermsPageClient terms={termsV1} />)

      const checkbox = screen.getByRole('checkbox')
      const acceptButton = screen.getByRole('button', {
        name: /aceitar e continuar/i,
      })

      await waitFor(() => {
        expect(checkbox).toBeEnabled()
      })

      fireEvent.click(checkbox)
      await act(async () => {
        fireEvent.click(acceptButton)
      })

      expect(checkbox).not.toBeChecked()
      const alert = screen.getByRole('alert')
      expect(alert).toHaveTextContent(
        /Divergência de integridade no documento/i,
      )
      expect(alert).toHaveTextContent(/alterado/i)
      expect(mockRefresh).toHaveBeenCalled()

      const termsV2Markdown = `${SAMPLE_MARKDOWN}\n\n## 3. Nova Versão\nConteúdo atualizado.`
      rerender(
        <TermsPageClient
          terms={buildTerms({
            id: 'term-v2',
            content_markdown: termsV2Markdown,
            content_sha256: sha256Of(termsV2Markdown),
          })}
        />,
      )

      expect(screen.getByRole('alert')).toHaveTextContent(
        /Divergência de integridade no documento/i,
      )
    })
  })
})

describe('acceptTermsAction & requireActiveTerms', () => {
  const { cookies } = jest.requireMock('next/headers') as {
    cookies: jest.Mock
  }
  const { isValidSession, validateAndRefreshSession } = jest.requireMock(
    '@/auth/session',
  ) as {
    isValidSession: jest.Mock
    validateAndRefreshSession: jest.Mock
  }
  const { persistTicketModulePermissions } = jest.requireMock(
    '@/auth/persist-ticket-permissions',
  ) as {
    persistTicketModulePermissions: jest.Mock
  }
  const { fetchCurrentTerms } = jest.requireMock('@/lib/terms-of-use') as {
    fetchCurrentTerms: jest.Mock
  }
  const { TermsStatusError } = jest.requireActual(
    '@/lib/terms-of-use',
  ) as typeof import('@/lib/terms-of-use')
  const { acceptTermsAction: realAcceptTermsAction } = jest.requireActual(
    '@/app/termo-de-uso/actions',
  ) as typeof import('@/app/termo-de-uso/actions')
  const { requireActiveTerms } = jest.requireActual(
    '@/app/termo-de-uso/require-pending-terms',
  ) as typeof import('@/app/termo-de-uso/require-pending-terms')
  const { default: TermsOfUsePage } = jest.requireActual(
    '@/app/termo-de-uso/page',
  ) as typeof import('@/app/termo-de-uso/page')
  const { ServiceUnavailableScreen } = jest.requireActual(
    '@/components/custom/service-unavailable-screen',
  ) as typeof import('@/components/custom/service-unavailable-screen')

  const originalFetch = global.fetch

  const mockCookieStore = {
    get: jest.fn(() => ({ value: 'encrypted-session' })),
    set: jest.fn(),
    delete: jest.fn(),
  }

  beforeEach(() => {
    jest.clearAllMocks()
    cookies.mockReturnValue(mockCookieStore)
    isValidSession.mockReturnValue(true)
    validateAndRefreshSession.mockResolvedValue({
      status: 'ok',
      session: {
        accessToken: 'token-123',
        sessionId: 'sess-456',
        accessTokenExpiresAt: Date.now() + 60_000,
      },
      shouldClear: false,
      refreshed: false,
    })
  })

  afterEach(() => {
    global.fetch = originalFetch
  })

  it('acceptTermsAction refreshes session, persists session & ticket permissions on 2xx/404, and clears auth cookies on 401/expired session', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
    } as Response)

    const okResult = await realAcceptTermsAction({
      termVersionId: 'ver-1',
      contentSha256: 'abc123',
    })
    expect(okResult).toEqual({ success: true, message: null })
    expect(validateAndRefreshSession).toHaveBeenCalledWith(
      'encrypted-session',
      true,
      true,
    )
    expect(mockCookieStore.set).toHaveBeenCalledWith(
      'session',
      'sealed-token-123',
      expect.objectContaining({ httpOnly: true }),
    )
    expect(mockCookieStore.set).toHaveBeenCalledWith(
      'token',
      'token-123',
      expect.objectContaining({ httpOnly: true }),
    )
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/terms-of-use\/accept$/),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
          Authorization: 'Bearer token-123',
          'X-Civitas-Session-Id': 'sess-456',
        }),
        body: JSON.stringify({
          term_version_id: 'ver-1',
          content_sha256: 'abc123',
        }),
        signal: expect.any(AbortSignal),
      }),
    )
    expect(persistTicketModulePermissions).toHaveBeenCalledWith(
      'token-123',
      'sess-456',
      expect.any(Number),
    )

    jest.clearAllMocks()
    cookies.mockReturnValue(mockCookieStore)
    validateAndRefreshSession.mockResolvedValue({
      status: 'ok',
      session: {
        accessToken: 'token-123',
        sessionId: 'sess-456',
        accessTokenExpiresAt: Date.now() + 60_000,
      },
      shouldClear: false,
      refreshed: false,
    })
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 404,
    } as Response)
    expect(
      await realAcceptTermsAction({
        termVersionId: 'ver-1',
        contentSha256: 'abc123',
      }),
    ).toEqual({ success: true, code: 'not_found', message: null })
    expect(persistTicketModulePermissions).toHaveBeenCalledWith(
      'token-123',
      'sess-456',
      expect.any(Number),
    )

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ error_code: 'terms_hash_mismatch' }),
    } as Response)
    expect(
      await realAcceptTermsAction({
        termVersionId: 'ver-1',
        contentSha256: 'bad',
      }),
    ).toMatchObject({ success: false, code: 'hash_mismatch' })

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ error_code: 'terms_version_outdated' }),
    } as Response)
    expect(
      await realAcceptTermsAction({
        termVersionId: 'ver-1',
        contentSha256: 'old',
      }),
    ).toMatchObject({ success: false, code: 'outdated' })

    jest.clearAllMocks()
    cookies.mockReturnValue(mockCookieStore)
    validateAndRefreshSession.mockResolvedValue({
      status: 'ok',
      session: {
        accessToken: 'token-123',
        sessionId: 'sess-456',
        accessTokenExpiresAt: Date.now() + 60_000,
      },
      shouldClear: false,
      refreshed: false,
    })
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
    } as Response)
    expect(
      await realAcceptTermsAction({
        termVersionId: 'ver-1',
        contentSha256: 'abc123',
      }),
    ).toMatchObject({ success: false, code: 'unauthorized' })
    expect(mockCookieStore.set).toHaveBeenCalledWith(
      'session',
      '',
      expect.objectContaining({ maxAge: 0 }),
    )
    expect(mockCookieStore.set).toHaveBeenCalledWith(
      'token',
      '',
      expect.objectContaining({ maxAge: 0 }),
    )
    expect(mockCookieStore.delete).toHaveBeenCalledWith(
      TICKET_MODULE_PERMISSIONS_COOKIE,
    )

    jest.clearAllMocks()
    cookies.mockReturnValue(mockCookieStore)
    validateAndRefreshSession.mockResolvedValue({
      status: 'invalid',
      session: null,
      shouldClear: true,
      refreshed: false,
    })
    expect(
      await realAcceptTermsAction({
        termVersionId: 'ver-1',
        contentSha256: 'abc123',
      }),
    ).toMatchObject({ success: false, code: 'unauthorized' })
    expect(mockCookieStore.set).toHaveBeenCalledWith(
      'session',
      '',
      expect.objectContaining({ maxAge: 0 }),
    )
    expect(mockCookieStore.delete).toHaveBeenCalledWith(
      TICKET_MODULE_PERMISSIONS_COOKIE,
    )

    jest.clearAllMocks()
    cookies.mockReturnValue(mockCookieStore)
    validateAndRefreshSession.mockResolvedValue({
      status: 'unavailable',
      session: null,
      shouldClear: false,
      refreshed: false,
    })
    expect(
      await realAcceptTermsAction({
        termVersionId: 'ver-1',
        contentSha256: 'abc123',
      }),
    ).toEqual({
      success: false,
      code: 'error',
      message:
        'Serviço temporariamente indisponível. Tente novamente em instantes.',
    })
    expect(mockCookieStore.set).not.toHaveBeenCalled()
    expect(mockCookieStore.delete).not.toHaveBeenCalled()

    jest.clearAllMocks()
    cookies.mockReturnValue(mockCookieStore)
    validateAndRefreshSession.mockResolvedValue({
      status: 'ok',
      session: {
        accessToken: 'token-123',
        sessionId: 'sess-456',
        accessTokenExpiresAt: Date.now() + 60_000,
      },
      shouldClear: false,
      refreshed: false,
    })
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ code: 'user_deactivated' }),
    } as Response)
    expect(
      await realAcceptTermsAction({
        termVersionId: 'ver-1',
        contentSha256: 'abc123',
      }),
    ).toMatchObject({ success: false, code: 'unauthorized' })
    expect(mockCookieStore.set).toHaveBeenCalledWith(
      'session',
      '',
      expect.objectContaining({ maxAge: 0 }),
    )
    expect(mockCookieStore.set).toHaveBeenCalledWith(
      'token',
      '',
      expect.objectContaining({ maxAge: 0 }),
    )
    expect(mockCookieStore.delete).toHaveBeenCalledWith(
      TICKET_MODULE_PERMISSIONS_COOKIE,
    )

    jest.clearAllMocks()
    cookies.mockReturnValue(mockCookieStore)
    validateAndRefreshSession.mockResolvedValue({
      status: 'ok',
      session: {
        accessToken: 'token-new',
        sessionId: 'sess-456',
        accessTokenExpiresAt: Date.now() + 60_000,
      },
      shouldClear: false,
      refreshed: true,
    })
    global.fetch = jest.fn().mockRejectedValue(new TypeError('fetch failed'))
    expect(
      await realAcceptTermsAction({
        termVersionId: 'ver-1',
        contentSha256: 'abc123',
      }),
    ).toEqual({
      success: false,
      code: 'error',
      message:
        'Serviço temporariamente indisponível. Tente novamente em instantes.',
    })
    expect(mockCookieStore.set).toHaveBeenCalledWith(
      'session',
      'sealed-token-new',
      expect.objectContaining({ httpOnly: true }),
    )
    expect(mockCookieStore.set).not.toHaveBeenCalledWith(
      'session',
      '',
      expect.anything(),
    )
    expect(mockCookieStore.delete).not.toHaveBeenCalled()

    jest.clearAllMocks()
    cookies.mockReturnValue(mockCookieStore)
    validateAndRefreshSession.mockResolvedValue({
      status: 'ok',
      session: {
        accessToken: 'token-123',
        sessionId: 'sess-456',
        accessTokenExpiresAt: Date.now() + 60_000,
      },
      shouldClear: false,
      refreshed: false,
    })
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
    } as Response)
    expect(
      await realAcceptTermsAction({
        termVersionId: 'ver-1',
        contentSha256: 'abc123',
      }),
    ).toEqual({
      success: false,
      code: 'error',
      message:
        'Serviço temporariamente indisponível. Tente novamente em instantes.',
    })
    expect(mockCookieStore.set).not.toHaveBeenCalledWith(
      'session',
      '',
      expect.anything(),
    )
    expect(mockCookieStore.delete).not.toHaveBeenCalled()

    jest.clearAllMocks()
    cookies.mockReturnValue(mockCookieStore)
    expect(
      await realAcceptTermsAction({
        termVersionId: '   ',
        contentSha256: 'abc123',
      }),
    ).toEqual({
      success: false,
      code: 'error',
      message: 'Não foi possível registrar o aceite.',
    })
    expect(validateAndRefreshSession).not.toHaveBeenCalled()

    jest.clearAllMocks()
    cookies.mockReturnValue(mockCookieStore)
    validateAndRefreshSession.mockRejectedValueOnce(new Error('Session error'))
    expect(
      await realAcceptTermsAction({
        termVersionId: 'ver-1',
        contentSha256: 'abc123',
      }),
    ).toEqual({
      success: false,
      code: 'error',
      message: 'Não foi possível registrar o aceite.',
    })
  })

  it('requireActiveTerms returns terms for both accepted: false and accepted: true, redirects / on 404, and ends the session on 401', async () => {
    const pending = buildTerms({ accepted: false })
    fetchCurrentTerms.mockResolvedValueOnce(pending)
    await expect(requireActiveTerms()).resolves.toEqual({
      status: 'ok',
      terms: pending,
    })

    const accepted = buildTerms({
      accepted: true,
      accepted_at: '2026-12-04T17:32:10Z',
    })
    fetchCurrentTerms.mockResolvedValueOnce(accepted)
    await expect(requireActiveTerms()).resolves.toEqual({
      status: 'ok',
      terms: accepted,
    })

    fetchCurrentTerms.mockResolvedValueOnce(null)
    await expect(requireActiveTerms()).rejects.toThrow('NEXT_REDIRECT:/')

    fetchCurrentTerms.mockRejectedValueOnce(new TermsStatusError(401))
    await expect(requireActiveTerms()).rejects.toThrow(
      'NEXT_REDIRECT:/api/auth/session-expired',
    )
  })

  it('TermsOfUsePage renders ServiceUnavailableScreen when requireActiveTerms returns unavailable', async () => {
    validateAndRefreshSession.mockResolvedValueOnce({
      status: 'unavailable',
      session: null,
      shouldClear: false,
      refreshed: false,
    })

    const element = await TermsOfUsePage()
    expect(element.type).toBe(ServiceUnavailableScreen)
  })
})
