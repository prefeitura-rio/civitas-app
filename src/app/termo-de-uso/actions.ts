'use server'

import { cookies } from 'next/headers'

import { persistTicketModulePermissions } from '@/auth/persist-ticket-permissions'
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
import { TICKET_MODULE_PERMISSIONS_COOKIE } from '@/http/tickets/ticket-module-permissions-me'
import {
  readResponseErrorCode,
  shouldEndSession,
  USER_DEACTIVATED_CODE,
  USER_DEACTIVATED_MESSAGE,
} from '@/lib/auth-session-end'

export type AcceptTermsActionCode =
  | 'outdated'
  | 'hash_mismatch'
  | 'unauthorized'
  | 'not_found'
  | 'error'

export interface AcceptTermsActionInput {
  termVersionId: string
  contentSha256: string
}

export interface AcceptTermsActionResult {
  success: boolean
  code?: AcceptTermsActionCode
  message: string | null
}

function clearAuthCookies() {
  const cookieStore = cookies()
  for (const cookie of clearSessionCookies()) {
    cookieStore.set(cookie.name, cookie.value, cookie.options)
  }
  cookieStore.delete(TICKET_MODULE_PERMISSIONS_COOKIE)
}

function serviceUnavailableResult(): AcceptTermsActionResult {
  return {
    success: false,
    code: 'error',
    message:
      'Serviço temporariamente indisponível. Tente novamente em instantes.',
  }
}

function unauthorizedResult(errorCode?: string): AcceptTermsActionResult {
  return {
    success: false,
    code: 'unauthorized',
    message:
      errorCode === USER_DEACTIVATED_CODE
        ? USER_DEACTIVATED_MESSAGE
        : 'Sessão expirada. Entre novamente.',
  }
}

function persistSessionCookies(
  session: NonNullable<
    Awaited<ReturnType<typeof validateAndRefreshSession>>['session']
  >,
) {
  const cookieStore = cookies()
  const sessionCookie = serializeSession(session)
  const accessTokenCookie = serializeAccessToken(session)

  cookieStore.set(
    sessionCookie.name,
    sessionCookie.value,
    sessionCookie.options,
  )
  cookieStore.set(
    accessTokenCookie.name,
    accessTokenCookie.value,
    accessTokenCookie.options,
  )
}

async function readBackendErrorCode(
  response: Response,
): Promise<string | undefined> {
  try {
    const body = (await response.json()) as {
      error_code?: unknown
      code?: unknown
      detail?: { error_code?: unknown; code?: unknown }
    } | null

    if (!body || typeof body !== 'object') {
      return undefined
    }

    if (typeof body.error_code === 'string') {
      return body.error_code
    }
    if (typeof body.detail?.error_code === 'string') {
      return body.detail.error_code
    }
    if (typeof body.code === 'string') {
      return body.code
    }
    if (typeof body.detail?.code === 'string') {
      return body.detail.code
    }
  } catch {
    return undefined
  }
  return undefined
}

export async function acceptTermsAction(
  input: AcceptTermsActionInput,
): Promise<AcceptTermsActionResult> {
  if (
    typeof input?.termVersionId !== 'string' ||
    !input.termVersionId.trim() ||
    typeof input?.contentSha256 !== 'string' ||
    !input.contentSha256.trim()
  ) {
    return {
      success: false,
      code: 'error',
      message: 'Não foi possível registrar o aceite.',
    }
  }

  const sessionValue = cookies().get(getSessionCookieName())?.value
  let result: Awaited<ReturnType<typeof validateAndRefreshSession>>
  try {
    result = await validateAndRefreshSession(sessionValue, true, true)
  } catch {
    return {
      success: false,
      code: 'error',
      message: 'Não foi possível registrar o aceite.',
    }
  }

  if (result.status === 'unavailable') {
    return serviceUnavailableResult()
  }

  if (result.status === 'invalid') {
    clearAuthCookies()
    return unauthorizedResult(result.errorCode)
  }

  let response: Response
  try {
    response = await fetch(`${config.apiUrl}/terms-of-use/accept`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${result.session.accessToken}`,
        'X-Civitas-Session-Id': result.session.sessionId,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        term_version_id: input.termVersionId,
        content_sha256: input.contentSha256,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(AUTH_UPSTREAM_TIMEOUT_MS),
    })
  } catch {
    if (result.refreshed) {
      persistSessionCookies(result.session)
    }
    return serviceUnavailableResult()
  }

  const acceptErrorCode =
    response.status === 403 ? await readResponseErrorCode(response) : undefined

  if (shouldEndSession(response.status, acceptErrorCode)) {
    clearAuthCookies()
    return unauthorizedResult(acceptErrorCode)
  }

  if (isTransientUpstreamStatus(response.status)) {
    if (result.refreshed) {
      persistSessionCookies(result.session)
    }
    return serviceUnavailableResult()
  }

  persistSessionCookies(result.session)

  if (response.status === 404) {
    const maxAge = Math.max(
      1,
      Math.floor((result.session.accessTokenExpiresAt - Date.now()) / 1000),
    )
    await persistTicketModulePermissions(
      result.session.accessToken,
      result.session.sessionId,
      maxAge,
    )

    return {
      success: true,
      code: 'not_found',
      message: null,
    }
  }

  if (response.status === 409) {
    const errorCode = await readBackendErrorCode(response)
    if (errorCode === 'terms_hash_mismatch') {
      return {
        success: false,
        code: 'hash_mismatch',
        message:
          'O conteúdo do termo foi alterado durante a verificação. Recarregue a página e leia a versão atual.',
      }
    }

    return {
      success: false,
      code: 'outdated',
      message:
        'Uma nova versão do Termo de Uso foi publicada. Releia o documento atualizado para continuar.',
    }
  }

  if (!response.ok) {
    return {
      success: false,
      code: 'error',
      message: 'Não foi possível registrar o aceite.',
    }
  }

  const maxAge = Math.max(
    1,
    Math.floor((result.session.accessTokenExpiresAt - Date.now()) / 1000),
  )
  await persistTicketModulePermissions(
    result.session.accessToken,
    result.session.sessionId,
    maxAge,
  )

  return { success: true, message: null }
}
