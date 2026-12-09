import type { Metadata } from 'next'

import { ServiceUnavailableScreen } from '@/components/custom/service-unavailable-screen'

import { requireActiveTerms } from './require-pending-terms'
import { TermsPageClient } from './terms-page-client'

export const metadata: Metadata = {
  title: 'Termo de Uso | CIVITAS',
  robots: { index: false, follow: false },
}

export default async function TermsOfUsePage() {
  const result = await requireActiveTerms()
  if (result.status === 'unavailable') {
    return <ServiceUnavailableScreen />
  }

  return <TermsPageClient terms={result.terms} />
}
