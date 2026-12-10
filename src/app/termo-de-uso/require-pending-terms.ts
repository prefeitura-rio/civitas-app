import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import {
  getSessionCookieName,
  isTransientUpstreamStatus,
  isValidSession,
  validateAndRefreshSession,
} from '@/auth/session'
import { SESSION_EXPIRED_PATH, shouldEndSession } from '@/lib/auth-session-end'
import {
  type CurrentTerms,
  fetchCurrentTerms,
  TermsStatusError,
} from '@/lib/terms-of-use'

export type RequireTermsResult =
  | { status: 'ok'; terms: CurrentTerms }
  | { status: 'unavailable' }

export async function requireActiveTerms(): Promise<RequireTermsResult> {
  const sessionValue = cookies().get(getSessionCookieName())?.value
  if (!isValidSession(sessionValue)) {
    redirect('/auth/sign-in')
  }

  // Renova aqui o token vencido: sem isso a consulta abaixo volta 401 e derruba a sessão. Um Server Component não
  // grava o token novo; o BFF grava na primeira chamada do navegador.
  const result = await validateAndRefreshSession(sessionValue, false, true)
  if (result.status === 'unavailable') {
    return { status: 'unavailable' }
  }
  if (result.status === 'invalid') {
    redirect(SESSION_EXPIRED_PATH)
  }

  let terms: CurrentTerms | null
  try {
    terms = await fetchCurrentTerms(
      result.session.accessToken,
      result.session.sessionId,
    )
  } catch (error) {
    if (error instanceof TermsStatusError) {
      if (shouldEndSession(error.status, error.code)) {
        redirect(SESSION_EXPIRED_PATH)
      }
      if (isTransientUpstreamStatus(error.status)) {
        return { status: 'unavailable' }
      }
      throw error
    }
    return { status: 'unavailable' }
  }

  if (!terms) {
    redirect('/')
  }

  return { status: 'ok', terms }
}

export async function requirePendingTerms(): Promise<RequireTermsResult> {
  const active = await requireActiveTerms()

  if (active.status === 'unavailable') {
    return active
  }

  if (active.terms.accepted) {
    redirect('/')
  }

  return active
}
