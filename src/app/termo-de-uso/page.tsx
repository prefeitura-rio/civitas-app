import type { Metadata } from 'next'

import { requireActiveTerms } from './require-pending-terms'
import { TermsPageClient } from './terms-page-client'

export const metadata: Metadata = {
  title: 'Termo de Uso | CIVITAS',
  robots: { index: false, follow: false },
}

export default async function TermsOfUsePage() {
  const terms = await requireActiveTerms()

  return <TermsPageClient terms={terms} />
}
