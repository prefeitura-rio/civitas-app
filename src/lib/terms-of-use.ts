import { config } from '@/config'

export interface CurrentTerms {
  version: string
  title: string
  effective_label: string
  accepted: boolean
}

export class TermsStatusError extends Error {
  constructor(readonly status: number) {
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
  })

  if (response.status === 404) {
    return null
  }

  if (!response.ok) {
    throw new TermsStatusError(response.status)
  }

  return (await response.json()) as CurrentTerms
}
