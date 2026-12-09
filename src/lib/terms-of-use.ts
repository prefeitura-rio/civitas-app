import { AUTH_UPSTREAM_TIMEOUT_MS } from '@/auth/session'
import { config } from '@/config'
import { readResponseErrorCode } from '@/lib/auth-session-end'

export interface CurrentTerms {
  id: string
  version: string
  title: string
  subtitle: string | null
  effective_label: string
  content_markdown: string
  content_sha256: string
  published_at: string
  accepted: boolean
  accepted_at: string | null
}

export class TermsStatusError extends Error {
  constructor(
    readonly status: number,
    readonly code?: string,
  ) {
    super(`terms status ${status}`)
  }
}

export async function fetchCurrentTerms(
  accessToken: string,
  sessionId: string,
): Promise<CurrentTerms | null> {
  const response = await fetch(`${config.apiUrl}/terms-of-use/current`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'X-Civitas-Session-Id': sessionId,
      Accept: 'application/json',
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(AUTH_UPSTREAM_TIMEOUT_MS),
  })

  if (response.status === 404) {
    return null
  }

  if (!response.ok) {
    const errorCode = await readResponseErrorCode(response)
    throw new TermsStatusError(response.status, errorCode)
  }

  try {
    const data = await response.json()
    if (!data || typeof data !== 'object') {
      throw new TermsStatusError(502)
    }
    return data as CurrentTerms
  } catch (error) {
    if (error instanceof TermsStatusError) {
      throw error
    }
    throw new TermsStatusError(502)
  }
}
