/**
 * @jest-environment node
 *
 * session-touch must refresh before /users/me. Without refresh, an expired
 * access token clears a still-valid remember-me session.
 */
import { NextRequest } from 'next/server'

import { POST } from '@/app/api/auth/session-touch/route'
import { buildSessionFromTokenResponse, serializeSession } from '@/auth/session'

const originalFetch = global.fetch

describe('POST /api/auth/session-touch', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2024-06-01T12:00:00.000Z'))
    process.env.APP_URL = 'http://localhost:3000'
  })

  afterEach(() => {
    global.fetch = originalFetch
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  function makeRequest(sessionCookie: string) {
    return new NextRequest('http://localhost:3000/api/auth/session-touch', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        cookie: `session=${sessionCookie}`,
      },
    })
  }

  it('returns 200 and refreshes when access token is expired but remember-me is valid', async () => {
    const session = buildSessionFromTokenResponse(
      {
        access_token: 'old-token',
        expires_in: 10,
        session_id: 'session-1',
      },
      { username: 'user', password: 'pass' },
      true,
    )
    const cookie = serializeSession(session).value

    jest.setSystemTime(Date.now() + 20_000)

    global.fetch = jest.fn().mockImplementation(async (url: string) => {
      if (
        String(url).includes('/auth/token') ||
        String(url).includes('token')
      ) {
        return {
          ok: true,
          json: async () => ({
            access_token: 'new-token',
            expires_in: 3600,
            session_id: 'session-2',
          }),
        }
      }

      // /users/me
      return {
        ok: true,
        json: async () => ({ id: 'user' }),
      }
    }) as unknown as typeof fetch

    const response = await POST(makeRequest(cookie))
    const body = (await response.json()) as {
      authenticated: boolean
      refreshed: boolean
    }

    expect(response.status).toBe(200)
    expect(body).toEqual({ authenticated: true, refreshed: true })

    const setCookie = response.headers.getSetCookie?.() ?? []
    expect(
      setCookie.some(
        (c) => c.startsWith('session=') && !c.includes('Max-Age=0'),
      ),
    ).toBe(true)
    expect(setCookie.some((c) => c.startsWith('token=new-token'))).toBe(true)
  })

  it('returns 401 and clears cookies when upstream rejects the session', async () => {
    const session = buildSessionFromTokenResponse(
      {
        access_token: 'valid-token',
        expires_in: 3600,
        session_id: 'session-1',
      },
      { username: 'user', password: 'pass' },
      true,
    )
    const cookie = serializeSession(session).value

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ code: 'session_invalidated' }),
    }) as unknown as typeof fetch

    const response = await POST(makeRequest(cookie))
    const body = (await response.json()) as {
      authenticated: boolean
      code?: string
    }

    expect(response.status).toBe(401)
    expect(body.authenticated).toBe(false)
    expect(body.code).toBe('session_invalidated')

    const setCookie = response.headers.getSetCookie?.() ?? []
    expect(setCookie.some((c) => c.includes('Max-Age=0'))).toBe(true)
  })

  it('forwards user_deactivated from /users/me and clears cookies', async () => {
    const session = buildSessionFromTokenResponse(
      {
        access_token: 'valid-token',
        expires_in: 3600,
        session_id: 'session-1',
      },
      { username: 'user', password: 'pass' },
      true,
    )
    const cookie = serializeSession(session).value

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ code: 'user_deactivated' }),
    }) as unknown as typeof fetch

    const response = await POST(makeRequest(cookie))
    const body = (await response.json()) as { code?: string }

    expect(response.status).toBe(401)
    expect(body.code).toBe('user_deactivated')
    const setCookie = response.headers.getSetCookie?.() ?? []
    expect(setCookie.some((c) => c.includes('Max-Age=0'))).toBe(true)
  })

  it('forwards user_deactivated when the token refresh is refused', async () => {
    const session = buildSessionFromTokenResponse(
      { access_token: 'old-token', expires_in: 10, session_id: 'session-1' },
      { username: 'user', password: 'pass' },
      true,
    )
    const cookie = serializeSession(session).value
    jest.setSystemTime(Date.now() + 20_000)

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ code: 'user_deactivated' }),
    }) as unknown as typeof fetch

    const response = await POST(makeRequest(cookie))
    const body = (await response.json()) as { code?: string }

    expect(response.status).toBe(401)
    expect(body.code).toBe('user_deactivated')
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })

  it('returns 503 without clearing cookies when /users/me returns 503', async () => {
    const session = buildSessionFromTokenResponse(
      {
        access_token: 'valid-token',
        expires_in: 3600,
        session_id: 'session-1',
      },
      { username: 'user', password: 'pass' },
      true,
    )
    const cookie = serializeSession(session).value

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({ detail: 'Service Unavailable' }),
    }) as unknown as typeof fetch

    const response = await POST(makeRequest(cookie))
    const body = (await response.json()) as {
      authenticated: boolean
      unavailable?: boolean
    }

    expect(response.status).toBe(503)
    expect(body).toEqual({ authenticated: true, unavailable: true })
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/users/me'),
      expect.objectContaining({
        signal: expect.any(AbortSignal),
      }),
    )

    const setCookie = response.headers.getSetCookie?.() ?? []
    expect(setCookie.some((c) => c.includes('Max-Age=0'))).toBe(false)
  })

  it('returns 503 without clearing cookies when /users/me throws a network error', async () => {
    const session = buildSessionFromTokenResponse(
      {
        access_token: 'valid-token',
        expires_in: 3600,
        session_id: 'session-1',
      },
      { username: 'user', password: 'pass' },
      true,
    )
    const cookie = serializeSession(session).value

    global.fetch = jest
      .fn()
      .mockRejectedValue(
        new TypeError('fetch failed'),
      ) as unknown as typeof fetch

    const response = await POST(makeRequest(cookie))
    const body = (await response.json()) as {
      authenticated: boolean
      unavailable?: boolean
    }

    expect(response.status).toBe(503)
    expect(body).toEqual({ authenticated: true, unavailable: true })

    const setCookie = response.headers.getSetCookie?.() ?? []
    expect(setCookie.some((c) => c.includes('Max-Age=0'))).toBe(false)
  })

  it('returns 503 without clearing cookies when token refresh fails transiently (503)', async () => {
    const session = buildSessionFromTokenResponse(
      { access_token: 'old-token', expires_in: 10, session_id: 'session-1' },
      { username: 'user', password: 'pass' },
      true,
    )
    const cookie = serializeSession(session).value
    jest.setSystemTime(Date.now() + 20_000)

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
    }) as unknown as typeof fetch

    const response = await POST(makeRequest(cookie))
    const body = (await response.json()) as {
      authenticated: boolean
      unavailable?: boolean
    }

    expect(response.status).toBe(503)
    expect(body).toEqual({ authenticated: true, unavailable: true })
    expect(global.fetch).toHaveBeenCalledTimes(1)

    const setCookie = response.headers.getSetCookie?.() ?? []
    expect(setCookie.some((c) => c.includes('Max-Age=0'))).toBe(false)
  })

  it('persists refreshed cookies when refresh succeeds but /users/me returns 503', async () => {
    const session = buildSessionFromTokenResponse(
      { access_token: 'old-token', expires_in: 10, session_id: 'session-1' },
      { username: 'user', password: 'pass' },
      true,
    )
    const cookie = serializeSession(session).value
    jest.setSystemTime(Date.now() + 20_000)

    global.fetch = jest.fn().mockImplementation(async (url: string) => {
      if (String(url).includes('/auth/token')) {
        return {
          ok: true,
          json: async () => ({
            access_token: 'new-token',
            expires_in: 3600,
            session_id: 'session-2',
          }),
        }
      }

      return {
        ok: false,
        status: 503,
      }
    }) as unknown as typeof fetch

    const response = await POST(makeRequest(cookie))
    const body = (await response.json()) as {
      authenticated: boolean
      unavailable?: boolean
    }

    expect(response.status).toBe(503)
    expect(body).toEqual({ authenticated: true, unavailable: true })
    expect(global.fetch).toHaveBeenCalledTimes(2)

    const setCookie = response.headers.getSetCookie?.() ?? []
    expect(setCookie.some((c) => c.includes('Max-Age=0'))).toBe(false)
    expect(
      setCookie.some(
        (c) => c.startsWith('session=') && !c.includes('Max-Age=0'),
      ),
    ).toBe(true)
    expect(setCookie.some((c) => c.startsWith('token=new-token'))).toBe(true)
  })

  it('returns 503 without clearing cookies when /users/me returns 403 without user_deactivated', async () => {
    const session = buildSessionFromTokenResponse(
      {
        access_token: 'valid-token',
        expires_in: 3600,
        session_id: 'session-1',
      },
      { username: 'user', password: 'pass' },
      true,
    )
    const cookie = serializeSession(session).value

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ detail: 'Forbidden' }),
    }) as unknown as typeof fetch

    const response = await POST(makeRequest(cookie))
    const body = (await response.json()) as {
      authenticated: boolean
      unavailable?: boolean
    }

    expect(response.status).toBe(503)
    expect(body).toEqual({ authenticated: true, unavailable: true })

    const setCookie = response.headers.getSetCookie?.() ?? []
    expect(setCookie.some((c) => c.includes('Max-Age=0'))).toBe(false)
  })
})
