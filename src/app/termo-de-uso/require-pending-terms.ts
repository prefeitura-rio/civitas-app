import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import {
  getSessionCookieName,
  isValidSession,
  validateAndRefreshSession,
} from '@/auth/session'
import { SESSION_EXPIRED_PATH } from '@/lib/auth-session-end'
import {
  type CurrentTerms,
  fetchCurrentTerms,
  TermsStatusError,
} from '@/lib/terms-of-use'

export async function requireActiveTerms(): Promise<CurrentTerms> {
  const sessionValue = cookies().get(getSessionCookieName())?.value
  if (!isValidSession(sessionValue)) {
    redirect('/auth/sign-in')
  }

  // Renova aqui o token vencido: sem isso a consulta abaixo volta 401 e derruba a sessão. Um Server Component não
  // grava o token novo; o BFF grava na primeira chamada do navegador.
  const result = await validateAndRefreshSession(sessionValue, false, true)
  if (!result.session) {
    redirect(SESSION_EXPIRED_PATH)
  }

  let terms: CurrentTerms | null
  try {
    terms = await fetchCurrentTerms(
      result.session.accessToken,
      result.session.sessionId,
    )
  } catch (error) {
    if (error instanceof TermsStatusError && error.status === 401) {
      redirect(SESSION_EXPIRED_PATH)
    }
    throw error
  }

  if (!terms) {
    redirect('/')
  }

  return terms
}

export async function requirePendingTerms(): Promise<CurrentTerms> {
  const terms = await requireActiveTerms()

  if (terms.accepted) {
    redirect('/')
  }

  return terms
}
