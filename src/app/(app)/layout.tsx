import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import {
  getSessionCookieName,
  isTransientUpstreamStatus,
  isValidSession,
  validateAndRefreshSession,
} from '@/auth/session'
import { ApiOutageBanner } from '@/components/custom/api-outage-banner'
import { ServiceUnavailableScreen } from '@/components/custom/service-unavailable-screen'
import { SessionActivityTracker } from '@/components/custom/session-activity-tracker'
import { InstitutionAuthoritiesContextProvider } from '@/contexts/institution-authorities-context'
import { MonitoredPlatesContextProvider } from '@/contexts/monitored-plates-context'
import { OperationsContextProvider } from '@/contexts/operations-context'
import { RequestingInstitutionsContextProvider } from '@/contexts/requesting-institutions-context'
import { CustomQueryClientProvider } from '@/hooks/query-client-provider'
import {
  parseTicketModulePermissionsCookie,
  TICKET_MODULE_PERMISSIONS_COOKIE,
} from '@/http/tickets/ticket-module-permissions-me'
import { SESSION_EXPIRED_PATH, shouldEndSession } from '@/lib/auth-session-end'
import { fetchCurrentTerms, TermsStatusError } from '@/lib/terms-of-use'

import { ImpersonationShell } from './components/impersonation/impersonation-shell'
import { Sidebar } from './components/sidebar'

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const sessionValue = cookies().get(getSessionCookieName())?.value

  if (!isValidSession(sessionValue)) {
    redirect('/auth/sign-in')
  }

  // Renova aqui o token vencido: sem isso a consulta abaixo volta 401 e derruba a sessão. Um layout não grava o
  // token novo; o BFF grava na primeira chamada do navegador.
  const result = await validateAndRefreshSession(sessionValue, false, true)
  if (result.status === 'unavailable') {
    return <ServiceUnavailableScreen />
  }
  if (result.status === 'invalid') {
    redirect(SESSION_EXPIRED_PATH)
  }

  let terms = null
  try {
    terms = await fetchCurrentTerms(
      result.session.accessToken,
      result.session.sessionId,
    )
  } catch (error) {
    if (error instanceof TermsStatusError) {
      if (shouldEndSession(error.status, error.code)) {
        redirect(SESSION_EXPIRED_PATH)
      }
      if (isTransientUpstreamStatus(error.status)) {
        return <ServiceUnavailableScreen />
      }
      redirect('/termo-de-uso')
    }
    return <ServiceUnavailableScreen />
  }

  if (terms && !terms.accepted) {
    redirect('/termo-de-uso')
  }

  const ticketPermissionsFromCookie = parseTicketModulePermissionsCookie(
    cookies().get(TICKET_MODULE_PERMISSIONS_COOKIE)?.value,
  )

  return (
    <CustomQueryClientProvider>
      <RequestingInstitutionsContextProvider>
        <InstitutionAuthoritiesContextProvider>
          <OperationsContextProvider>
            <MonitoredPlatesContextProvider>
              <div className="flex min-h-screen w-full">
                <SessionActivityTracker />
                <Sidebar
                  initialTicketModulePermissions={ticketPermissionsFromCookie}
                  hasActiveTerms={terms !== null}
                />
                <ImpersonationShell>
                  {children}
                  <ApiOutageBanner />
                </ImpersonationShell>
              </div>
            </MonitoredPlatesContextProvider>
          </OperationsContextProvider>
        </InstitutionAuthoritiesContextProvider>
      </RequestingInstitutionsContextProvider>
    </CustomQueryClientProvider>
  )
}
