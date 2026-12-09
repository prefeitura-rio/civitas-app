/**
 * Guard do app no servidor. Uma sessão que o civitas-api recusa precisa terminar em /api/auth/session-expired (que
 * apaga o cookie): um redirect direto para /auth/sign-in volta para / pelo layout de /auth e fica em loop.
 */
import React from 'react'

import AppLayout from '@/app/(app)/layout'
import { buildSessionFromTokenResponse, serializeSession } from '@/auth/session'
import { ApiOutageBanner } from '@/components/custom/api-outage-banner'
import { ServiceUnavailableScreen } from '@/components/custom/service-unavailable-screen'

let sessionCookie: string | undefined

jest.mock('next/headers', () => ({
  cookies: () => ({
    get: (name: string) =>
      name === 'session' && sessionCookie
        ? { name, value: sessionCookie }
        : undefined,
  }),
}))

jest.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`)
  },
}))

jest.mock('@/components/custom/api-outage-banner', () => ({
  ApiOutageBanner: () => null,
}))
jest.mock('@/components/custom/session-activity-tracker', () => ({
  SessionActivityTracker: () => null,
}))
jest.mock('@/components/custom/service-unavailable-screen', () => ({
  ServiceUnavailableScreen: () => <div data-testid="service-unavailable" />,
}))
jest.mock('@/app/(app)/components/sidebar', () => ({ Sidebar: () => null }))
jest.mock('@/app/(app)/components/impersonation/impersonation-shell', () => ({
  ImpersonationShell: () => null,
}))
jest.mock('@/hooks/query-client-provider', () => ({
  CustomQueryClientProvider: () => null,
}))
jest.mock('@/contexts/institution-authorities-context', () => ({
  InstitutionAuthoritiesContextProvider: () => null,
}))
jest.mock('@/contexts/monitored-plates-context', () => ({
  MonitoredPlatesContextProvider: () => null,
}))
jest.mock('@/contexts/operations-context', () => ({
  OperationsContextProvider: () => null,
}))
jest.mock('@/contexts/requesting-institutions-context', () => ({
  RequestingInstitutionsContextProvider: () => null,
}))

const acceptedTerms = {
  id: 'terms-1',
  version: '1',
  title: 'Termo',
  subtitle: null,
  effective_label: '',
  content_markdown: '',
  content_sha256: '',
  published_at: '2024-06-01T00:00:00.000Z',
  accepted: true,
  accepted_at: '2024-06-01T00:00:00.000Z',
}

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }
}

/** civitas-api simulado: /auth/token renova (ou recusa) e /terms-of-use/current só aceita `validToken`. */
function mockApi({
  validToken,
  refresh,
}: {
  validToken: string
  refresh: 'ok' | 'fail'
}) {
  global.fetch = jest.fn(async (url: string, init?: RequestInit) => {
    if (String(url).includes('/terms-of-use/current')) {
      const headers = init?.headers as Record<string, string>
      return headers.Authorization === `Bearer ${validToken}`
        ? jsonResponse(200, acceptedTerms)
        : jsonResponse(401, { code: 'token_expired' })
    }
    if (refresh === 'fail') {
      return jsonResponse(401, { code: 'invalid_grant' })
    }
    return jsonResponse(200, {
      access_token: 'new-token',
      expires_in: 3600,
      session_id: 'session-1',
    })
  }) as unknown as typeof fetch
}

function sealSession(accessTokenExpiresInSeconds: number) {
  const session = buildSessionFromTokenResponse(
    {
      access_token: 'old-token',
      expires_in: accessTokenExpiresInSeconds,
      session_id: 'session-1',
    },
    { username: 'user', password: 'pass' },
    true,
  )
  return serializeSession(session).value
}

function renderLayout() {
  return AppLayout({ children: null })
}

function containsElementType(
  node: React.ReactNode,
  targetType: unknown,
): boolean {
  let found = false
  React.Children.forEach(node, (child) => {
    if (found || !React.isValidElement(child)) {
      return
    }
    if (child.type === targetType) {
      found = true
      return
    }
    const props = child.props as { children?: React.ReactNode } | undefined
    if (props?.children && containsElementType(props.children, targetType)) {
      found = true
    }
  })
  return found
}

describe('AppLayout', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2024-06-01T12:00:00.000Z'))
  })

  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
    sessionCookie = undefined
  })

  it('encerra a sessão (e não só redireciona ao login) quando a API recusa o token', async () => {
    sessionCookie = sealSession(3600)
    mockApi({ validToken: 'some-other-token', refresh: 'ok' })

    await expect(renderLayout()).rejects.toThrow(
      'NEXT_REDIRECT /api/auth/session-expired',
    )
  })

  it('renova o token vencido antes de consultar o Termo de Uso', async () => {
    sessionCookie = sealSession(10)
    jest.setSystemTime(Date.now() + 20_000)
    mockApi({ validToken: 'new-token', refresh: 'ok' })

    await expect(renderLayout()).resolves.toBeTruthy()
  })

  it('encerra a sessão quando a renovação do token é recusada', async () => {
    sessionCookie = sealSession(10)
    jest.setSystemTime(Date.now() + 20_000)
    mockApi({ validToken: 'new-token', refresh: 'fail' })

    await expect(renderLayout()).rejects.toThrow(
      'NEXT_REDIRECT /api/auth/session-expired',
    )
  })

  it('renderiza ServiceUnavailableScreen sem encerrar sessão quando a renovação do token falha com 503', async () => {
    sessionCookie = sealSession(10)
    jest.setSystemTime(Date.now() + 20_000)
    global.fetch = jest
      .fn()
      .mockResolvedValue(
        jsonResponse(503, { detail: 'service unavailable' }),
      ) as unknown as typeof fetch

    const element = await renderLayout()

    expect(element.type).toBe(ServiceUnavailableScreen)
  })

  it('renderiza ServiceUnavailableScreen sem redirecionar para /termo-de-uso quando /terms-of-use/current retorna 503 ou falha de rede', async () => {
    sessionCookie = sealSession(3600)
    global.fetch = jest
      .fn()
      .mockResolvedValue(
        jsonResponse(503, { detail: 'service unavailable' }),
      ) as unknown as typeof fetch

    const statusElement = await renderLayout()
    expect(statusElement.type).toBe(ServiceUnavailableScreen)

    global.fetch = jest
      .fn()
      .mockRejectedValue(
        new TypeError('fetch failed'),
      ) as unknown as typeof fetch

    const networkElement = await renderLayout()
    expect(networkElement.type).toBe(ServiceUnavailableScreen)
  })

  it('encerra a sessão quando /terms-of-use/current retorna 403 user_deactivated', async () => {
    sessionCookie = sealSession(3600)
    global.fetch = jest
      .fn()
      .mockResolvedValue(
        jsonResponse(403, { code: 'user_deactivated' }),
      ) as unknown as typeof fetch

    await expect(renderLayout()).rejects.toThrow(
      'NEXT_REDIRECT /api/auth/session-expired',
    )
  })

  it('monta ApiOutageBanner dentro do layout autenticado quando sessão e termos são válidos', async () => {
    sessionCookie = sealSession(3600)
    mockApi({ validToken: 'old-token', refresh: 'ok' })

    const element = await renderLayout()

    expect(containsElementType(element, ApiOutageBanner)).toBe(true)
  })
})
