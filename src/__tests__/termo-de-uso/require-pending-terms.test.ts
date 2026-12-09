/**
 * Guard das páginas do Termo de Uso. Como no layout do app, uma sessão recusada termina em
 * /api/auth/session-expired, que apaga o cookie, para não entrar em loop com o layout de /auth.
 */
import {
  requireActiveTerms,
  requirePendingTerms,
} from '@/app/termo-de-uso/require-pending-terms'
import { buildSessionFromTokenResponse, serializeSession } from '@/auth/session'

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

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }
}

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
        ? jsonResponse(200, { id: 'terms-1', accepted: false })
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

describe('requireActiveTerms', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2024-06-01T12:00:00.000Z'))
  })

  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
    sessionCookie = undefined
  })

  it('encerra a sessão quando a API recusa o token', async () => {
    sessionCookie = sealSession(3600)
    mockApi({ validToken: 'some-other-token', refresh: 'ok' })

    await expect(requireActiveTerms()).rejects.toThrow(
      'NEXT_REDIRECT /api/auth/session-expired',
    )
  })

  it('renova o token vencido antes de consultar o Termo de Uso', async () => {
    sessionCookie = sealSession(10)
    jest.setSystemTime(Date.now() + 20_000)
    mockApi({ validToken: 'new-token', refresh: 'ok' })

    await expect(requireActiveTerms()).resolves.toMatchObject({
      status: 'ok',
      terms: expect.objectContaining({
        id: 'terms-1',
      }),
    })
  })

  it('encerra a sessão quando a renovação do token é recusada', async () => {
    sessionCookie = sealSession(10)
    jest.setSystemTime(Date.now() + 20_000)
    mockApi({ validToken: 'new-token', refresh: 'fail' })

    await expect(requireActiveTerms()).rejects.toThrow(
      'NEXT_REDIRECT /api/auth/session-expired',
    )
  })

  it('retorna unavailable sem encerrar sessão quando refresh ou /terms-of-use/current falha com 503 ou erro de rede', async () => {
    sessionCookie = sealSession(10)
    jest.setSystemTime(Date.now() + 20_000)
    global.fetch = jest
      .fn()
      .mockResolvedValue(jsonResponse(503, {})) as unknown as typeof fetch

    await expect(requireActiveTerms()).resolves.toEqual({
      status: 'unavailable',
    })

    sessionCookie = sealSession(3600)
    global.fetch = jest
      .fn()
      .mockResolvedValue(jsonResponse(503, {})) as unknown as typeof fetch

    await expect(requireActiveTerms()).resolves.toEqual({
      status: 'unavailable',
    })
    await expect(requirePendingTerms()).resolves.toEqual({
      status: 'unavailable',
    })

    global.fetch = jest
      .fn()
      .mockRejectedValue(
        new TypeError('fetch failed'),
      ) as unknown as typeof fetch

    await expect(requireActiveTerms()).resolves.toEqual({
      status: 'unavailable',
    })
  })

  it('encerra a sessão quando /terms-of-use/current retorna 403 user_deactivated', async () => {
    sessionCookie = sealSession(3600)
    global.fetch = jest
      .fn()
      .mockResolvedValue(
        jsonResponse(403, { code: 'user_deactivated' }),
      ) as unknown as typeof fetch

    await expect(requireActiveTerms()).rejects.toThrow(
      'NEXT_REDIRECT /api/auth/session-expired',
    )
  })
})
