import type { Metadata } from 'next'

import { requirePendingTerms } from './require-pending-terms'

export const metadata: Metadata = {
  title: 'Termo de Uso | CIVITAS',
  robots: { index: false, follow: false },
}

export default async function TermsOfUsePage() {
  await requirePendingTerms()

  return <main className="min-h-dvh bg-background" />
}
