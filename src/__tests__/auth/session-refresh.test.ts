import {
  buildSessionFromTokenResponse,
  isTransientUpstreamStatus,
  serializeSession,
  validateAndRefreshSession,
} from '@/auth/session'

describe('validateAndRefreshSession', () => {
  const credentials = { username: 'user', password: 'pass' }

  beforeEach(() => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2024-06-01T12:00:00.000Z'))
  })

  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  function sealedRememberMeSession(expiresInSeconds: number) {
    const session = buildSessionFromTokenResponse(
      {
        access_token: 'old-token',
        expires_in: expiresInSeconds,
        session_id: 'session-1',
      },
      credentials,
      true,
    )
    return serializeSession(session).value
  }

  it('refreshes an expired access token when remember-me session is still valid', async () => {
    const cookie = sealedRememberMeSession(10)

    // Token expired; idle/absolute still valid (long absolute = 7d in jest.setup).
    jest.setSystemTime(Date.now() + 20_000)

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        access_token: 'new-token',
        expires_in: 3600,
        session_id: 'session-2',
      }),
    }) as unknown as typeof fetch

    const result = await validateAndRefreshSession(cookie, true, true)

    expect(result.status).toBe('ok')
    expect(result.shouldClear).toBe(false)
    expect(result.refreshed).toBe(true)
    expect(result.session?.accessToken).toBe('new-token')
    expect(result.session?.sessionId).toBe('session-2')
    expect(result.session?.rememberMe).toBe(true)
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })

  it('does not refresh when refreshIfNeeded is false (session-touch regression)', async () => {
    const cookie = sealedRememberMeSession(10)
    jest.setSystemTime(Date.now() + 20_000)

    global.fetch = jest.fn() as unknown as typeof fetch

    const result = await validateAndRefreshSession(cookie, true, false)

    expect(result.status).toBe('ok')
    expect(result.shouldClear).toBe(false)
    expect(result.refreshed).toBe(false)
    expect(result.session?.accessToken).toBe('old-token')
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('clears the session when refresh is required but token refresh fails', async () => {
    const cookie = sealedRememberMeSession(10)
    jest.setSystemTime(Date.now() + 20_000)

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
    }) as unknown as typeof fetch

    const result = await validateAndRefreshSession(cookie, true, true)

    expect(result.status).toBe('invalid')
    expect(result.session).toBeNull()
    expect(result.shouldClear).toBe(true)
    expect(result.refreshed).toBe(false)
  })

  it('keeps the error code when the refresh is refused', async () => {
    const cookie = sealedRememberMeSession(10)
    jest.setSystemTime(Date.now() + 20_000)

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ code: 'user_deactivated' }),
    }) as unknown as typeof fetch

    const result = await validateAndRefreshSession(cookie, true, true)

    expect(result.status).toBe('invalid')
    expect(result.session).toBeNull()
    expect(result.shouldClear).toBe(true)
    expect(result.errorCode).toBe('user_deactivated')
  })

  it('has no error code when the refused refresh body is not JSON', async () => {
    const cookie = sealedRememberMeSession(10)
    jest.setSystemTime(Date.now() + 20_000)

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => {
        throw new Error('not json')
      },
    }) as unknown as typeof fetch

    const result = await validateAndRefreshSession(cookie, true, true)

    expect(result.status).toBe('invalid')
    expect(result.session).toBeNull()
    expect(result.errorCode).toBeUndefined()
  })

  it("returns status: 'unavailable' and shouldClear: false when refresh returns 503 on an expired token", async () => {
    const cookie = sealedRememberMeSession(10)
    jest.setSystemTime(Date.now() + 20_000)

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
    }) as unknown as typeof fetch

    const result = await validateAndRefreshSession(cookie, true, true)

    expect(result.status).toBe('unavailable')
    expect(result.session).toBeNull()
    expect(result.shouldClear).toBe(false)
    expect(result.refreshed).toBe(false)
    expect(global.fetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        signal: expect.any(AbortSignal),
      }),
    )
  })

  it("returns status: 'unavailable' and shouldClear: false on 500, 429, network rejection, and AbortError", async () => {
    const cookie = sealedRememberMeSession(10)
    jest.setSystemTime(Date.now() + 20_000)

    const failureCases: Array<() => Promise<unknown>> = [
      () => Promise.resolve({ ok: false, status: 500 }),
      () => Promise.resolve({ ok: false, status: 429 }),
      () => Promise.reject(new TypeError('fetch failed')),
      () => Promise.reject(new DOMException('timeout', 'AbortError')),
    ]

    for (const makeFetchResult of failureCases) {
      global.fetch = jest
        .fn()
        .mockImplementation(makeFetchResult) as unknown as typeof fetch

      const result = await validateAndRefreshSession(cookie, true, true)

      expect(result.status).toBe('unavailable')
      expect(result.session).toBeNull()
      expect(result.shouldClear).toBe(false)
      expect(result.refreshed).toBe(false)
    }
  })

  it('reuses a still-valid access token when refresh fails transiently inside the 60s leeway', async () => {
    const cookie = sealedRememberMeSession(120)
    jest.setSystemTime(Date.now() + 80_000)

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
    }) as unknown as typeof fetch

    const result = await validateAndRefreshSession(cookie, true, true)

    expect(result.status).toBe('ok')
    expect(result.shouldClear).toBe(false)
    expect(result.refreshed).toBe(false)
    expect(result.session?.accessToken).toBe('old-token')
    expect(result.session?.lastActivityAt).toBe(Date.now())
  })

  it("returns status: 'unavailable' when access token expires while refresh fetch is pending and times out", async () => {
    const cookie = sealedRememberMeSession(120)
    jest.setSystemTime(Date.now() + 115_000)

    global.fetch = jest.fn().mockImplementation(async () => {
      jest.setSystemTime(Date.now() + 10_000)
      throw new DOMException('timeout', 'TimeoutError')
    }) as unknown as typeof fetch

    const result = await validateAndRefreshSession(cookie, true, true)

    expect(result.status).toBe('unavailable')
    expect(result.session).toBeNull()
    expect(result.shouldClear).toBe(false)
    expect(result.refreshed).toBe(false)
  })

  it("returns status: 'unavailable' and shouldClear: false when 200 response.json() rejects (timeout, stream error, or HTML body)", async () => {
    const cookie = sealedRememberMeSession(10)
    jest.setSystemTime(Date.now() + 20_000)

    const jsonErrors: Array<() => Promise<unknown>> = [
      () => Promise.reject(new DOMException('timeout', 'TimeoutError')),
      () => Promise.reject(new TypeError('terminated')),
      () => Promise.reject(new SyntaxError('Unexpected token < in JSON')),
    ]

    for (const makeJson of jsonErrors) {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: makeJson,
      }) as unknown as typeof fetch

      const result = await validateAndRefreshSession(cookie, true, true)

      expect(result.status).toBe('unavailable')
      expect(result.session).toBeNull()
      expect(result.shouldClear).toBe(false)
      expect(result.refreshed).toBe(false)
    }
  })

  it("returns status: 'invalid' and shouldClear: true when 200 refresh payload is null or primitive", async () => {
    const cookie = sealedRememberMeSession(10)
    jest.setSystemTime(Date.now() + 20_000)

    for (const payload of [null, 'unexpected-string', 42]) {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => payload,
      }) as unknown as typeof fetch

      const result = await validateAndRefreshSession(cookie, true, true)

      expect(result.status).toBe('invalid')
      expect(result.session).toBeNull()
      expect(result.shouldClear).toBe(true)
      expect(result.refreshed).toBe(false)
    }
  })

  it("clears the session with status: 'invalid' on 400 invalid_grant from /auth/token", async () => {
    const cookie = sealedRememberMeSession(10)
    jest.setSystemTime(Date.now() + 20_000)

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: 'invalid_grant' }),
    }) as unknown as typeof fetch

    const result = await validateAndRefreshSession(cookie, true, true)

    expect(result.status).toBe('invalid')
    expect(result.session).toBeNull()
    expect(result.shouldClear).toBe(true)
    expect(result.refreshed).toBe(false)
  })

  it("returns status: 'invalid' and shouldClear: true when refresh payload is missing token fields", async () => {
    const cookie = sealedRememberMeSession(10)
    jest.setSystemTime(Date.now() + 20_000)

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({}),
    }) as unknown as typeof fetch

    const result = await validateAndRefreshSession(cookie, true, true)

    expect(result.status).toBe('invalid')
    expect(result.session).toBeNull()
    expect(result.shouldClear).toBe(true)
    expect(result.refreshed).toBe(false)
  })

  it("returns status: 'invalid' and shouldClear: true when session cookie is missing or expired", async () => {
    const missing = await validateAndRefreshSession(undefined, true, true)
    expect(missing).toEqual({
      status: 'invalid',
      session: null,
      shouldClear: true,
      refreshed: false,
    })

    const cookie = sealedRememberMeSession(10)
    jest.setSystemTime(Date.now() + 3600_001)
    const expired = await validateAndRefreshSession(cookie, true, true)
    expect(expired).toEqual({
      status: 'invalid',
      session: null,
      shouldClear: true,
      refreshed: false,
    })
  })
})

describe('isTransientUpstreamStatus', () => {
  it.each([
    [429, true],
    [500, true],
    [502, true],
    [503, true],
    [200, false],
    [400, false],
    [401, false],
    [403, false],
    [499, false],
  ])('classifies HTTP %i as transient=%s', (status, expected) => {
    expect(isTransientUpstreamStatus(status)).toBe(expected)
  })
})
