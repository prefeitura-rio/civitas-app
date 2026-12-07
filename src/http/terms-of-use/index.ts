import { api } from '@/lib/api'
import { normalizeCanonicalMarkdown } from '@/lib/terms-of-use/canonical-markdown'

import type {
  TermsVersionDetail,
  TermsVersionPayload,
  TermsVersionsListResponse,
  TermsVersionSummary,
} from './types'

function versionPath(id: string, suffix = ''): string {
  return `/terms-of-use/versions/${encodeURIComponent(id)}${suffix}`
}

function normalizeDraftPayload(
  payload: TermsVersionPayload,
): TermsVersionPayload {
  return {
    ...payload,
    content_markdown: normalizeCanonicalMarkdown(payload.content_markdown),
  }
}

export async function listTermsVersions(): Promise<TermsVersionSummary[]> {
  const response = await api.get<TermsVersionsListResponse>(
    '/terms-of-use/versions',
  )
  return response.data.items
}

export async function getTermsVersion(id: string): Promise<TermsVersionDetail> {
  const response = await api.get<TermsVersionDetail>(versionPath(id))
  return response.data
}

export async function createTermsDraft(
  payload: TermsVersionPayload,
): Promise<TermsVersionDetail> {
  const response = await api.post<TermsVersionDetail>(
    '/terms-of-use/versions',
    normalizeDraftPayload(payload),
  )
  return response.data
}

export async function updateTermsDraft(
  id: string,
  payload: TermsVersionPayload,
): Promise<TermsVersionDetail> {
  const response = await api.put<TermsVersionDetail>(
    versionPath(id),
    normalizeDraftPayload(payload),
  )
  return response.data
}

export async function deleteTermsDraft(id: string): Promise<void> {
  await api.delete(versionPath(id))
}

export async function publishTermsVersion(
  id: string,
): Promise<TermsVersionDetail> {
  const response = await api.post<TermsVersionDetail>(
    versionPath(id, '/publish'),
  )
  return response.data
}

export async function deactivateTermsVersion(
  id: string,
): Promise<TermsVersionDetail> {
  const response = await api.post<TermsVersionDetail>(
    versionPath(id, '/deactivate'),
  )
  return response.data
}
