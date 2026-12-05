import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import {
  getSessionCookieName,
  isValidSession,
  validateAndRefreshSession,
} from '@/auth/session'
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

  const result = await validateAndRefreshSession(sessionValue, false, false)
  if (!result.session) {
    redirect('/auth/sign-in')
  }

  let terms: CurrentTerms | null
  try {
    terms = await fetchCurrentTerms(
      result.session.accessToken,
      result.session.sessionId,
    )
  } catch (error) {
    if (error instanceof TermsStatusError && error.status === 401) {
      redirect('/auth/sign-in')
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
