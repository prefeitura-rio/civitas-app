export type TermsVersionStatus = 'draft' | 'published' | 'inactive'

export interface TermsVersionSummary {
  id: string
  version: string
  title: string
  subtitle: string | null
  effective_label: string
  change_summary: string | null
  status: TermsVersionStatus
  content_sha256: string | null
  created_at: string
  updated_at: string
  published_at: string | null
  deactivated_at: string | null
  created_by_name: string | null
  updated_by_name: string | null
  acceptance_count?: number
}

export interface TermsVersionDetail extends TermsVersionSummary {
  content_markdown: string
}

export interface TermsVersionPayload {
  version: string
  title: string
  subtitle?: string | null
  effective_label: string
  change_summary?: string | null
  content_markdown: string
}

export interface TermsVersionsListResponse {
  items: TermsVersionSummary[]
}

export interface AcceptTermsPayload {
  term_version_id: string
  content_sha256: string
}

export interface AcceptTermsResponse {
  term_version_id: string
  version: string
  content_sha256: string
  accepted_at: string
}
