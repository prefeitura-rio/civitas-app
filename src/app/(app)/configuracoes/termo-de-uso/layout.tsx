import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import {
  parseTicketModulePermissionsCookie,
  TICKET_MODULE_PERMISSIONS_COOKIE,
} from '@/http/tickets/ticket-module-permissions-me'

import { DeveloperRoleGate } from './components/developer-role-gate'

export default function ConfiguracoesTermoDeUsoLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const fromCookie = parseTicketModulePermissionsCookie(
    cookies().get(TICKET_MODULE_PERMISSIONS_COOKIE)?.value,
  )

  if (fromCookie && fromCookie.role !== 'Desenvolvedor') {
    redirect('/forbidden')
  }

  return (
    <DeveloperRoleGate initialTicketModulePermissions={fromCookie}>
      {children}
    </DeveloperRoleGate>
  )
}
