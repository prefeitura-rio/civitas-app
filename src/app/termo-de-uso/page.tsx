import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import Image from 'next/image'
import { redirect } from 'next/navigation'

import logoDisqueDenuncia from '@/assets/logo_disque_denuncia.png'
import logoPrefeituraCivitas from '@/assets/pref-civitas-horizontal-03-bco-cor-SB.png'
import {
  getSessionCookieName,
  isValidSession,
  validateAndRefreshSession,
} from '@/auth/session'
import { fetchCurrentTerms, TermsStatusError } from '@/lib/terms-of-use'

import { TermsAcceptance } from './terms-acceptance'

export const metadata: Metadata = {
  title: 'Termo de Uso | CIVITAS',
  robots: { index: false, follow: false },
}

export default async function TermsOfUsePage() {
  const sessionValue = cookies().get(getSessionCookieName())?.value
  if (!isValidSession(sessionValue)) {
    redirect('/auth/sign-in')
  }

  const result = await validateAndRefreshSession(sessionValue, false, false)
  if (!result.session) {
    redirect('/auth/sign-in')
  }

  let terms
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

  if (!terms || terms.accepted) {
    redirect('/')
  }

  return (
    <div className="flex h-dvh flex-col bg-background">
      <header className="flex h-14 shrink-0 items-center gap-6 border-b px-4">
        <Image
          src={logoPrefeituraCivitas}
          alt="Logo Prefeitura do Rio de Janeiro e CIVITAS Rio"
          className="h-8 w-auto"
        />
        <Image
          src={logoDisqueDenuncia}
          alt="Logo Disque Denúncia, telefone: 2253 1177"
          className="h-8 w-auto"
        />
      </header>
      <TermsAcceptance terms={terms} />
    </div>
  )
}
