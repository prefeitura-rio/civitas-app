import { NextRequest, NextResponse } from 'next/server'

import { isTrustedOrigin } from '@/auth/csrf'
import {
  AUTH_UPSTREAM_TIMEOUT_MS,
  clearSessionCookies,
  getSessionCookieName,
  isTransientUpstreamStatus,
  serializeAccessToken,
  serializeSession,
  validateAndRefreshSession,
} from '@/auth/session'
import { config } from '@/config'
import { readResponseErrorCode, shouldEndSession } from '@/lib/auth-session-end'

type ValidatedSession = Parameters<typeof serializeSession>[0]

function attachSessionCookies(
  response: NextResponse,
  session: ValidatedSession,
) {
  const sessionCookie = serializeSession(session)
  const accessTokenCookie = serializeAccessToken(session)

  response.cookies.set(
    sessionCookie.name,
    sessionCookie.value,
    sessionCookie.options,
  )
  response.cookies.set(
    accessTokenCookie.name,
    accessTokenCookie.value,
    accessTokenCookie.options,
  )
}

function invalidSessionResponse(code?: string) {
  const response = NextResponse.json(
    { authenticated: false, code },
    { status: 401 },
  )
  for (const cookie of clearSessionCookies()) {
    response.cookies.set(cookie.name, cookie.value, cookie.options)
  }

  return response
}

function unavailableResponse(session?: ValidatedSession, refreshed = false) {
  const response = NextResponse.json(
    { authenticated: true, unavailable: true },
    { status: 503 },
  )
  if (refreshed && session) {
    attachSessionCookies(response, session)
  }

  return response
}

export async function POST(request: NextRequest) {
  if (!isTrustedOrigin(request)) {
    return NextResponse.json(
      { message: 'CSRF validation failed' },
      { status: 403 },
    )
  }

  const sessionValue = request.cookies.get(getSessionCookieName())?.value

  const result = await validateAndRefreshSession(sessionValue, true, true)

  if (result.status === 'unavailable') {
    return unavailableResponse()
  }

  if (result.status === 'invalid') {
    return invalidSessionResponse(result.errorCode)
  }

  let validationResponse: Response
  try {
    validationResponse = await fetch(`${config.apiUrl}/users/me`, {
      headers: {
        Authorization: `Bearer ${result.session.accessToken}`,
        'X-Civitas-Session-Id': result.session.sessionId,
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(AUTH_UPSTREAM_TIMEOUT_MS),
    })
  } catch {
    return unavailableResponse(result.session, result.refreshed)
  }

  if (!validationResponse.ok) {
    if (isTransientUpstreamStatus(validationResponse.status)) {
      return unavailableResponse(result.session, result.refreshed)
    }

    const errorCode = await readResponseErrorCode(validationResponse)
    if (shouldEndSession(validationResponse.status, errorCode)) {
      return invalidSessionResponse(errorCode)
    }

    return unavailableResponse(result.session, result.refreshed)
  }

  const response = NextResponse.json({
    authenticated: true,
    refreshed: result.refreshed,
  })

  attachSessionCookies(response, result.session)

  return response
}
