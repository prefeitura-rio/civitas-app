'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { Spinner } from '@/components/custom/spinner'
import { useResolvedTicketModulePermissions } from '@/hooks/useQueries/useResolvedTicketModulePermissions'
import type { TicketModulePermissionsMeOut } from '@/http/tickets/ticket-module-permissions-me'

interface DeveloperRoleGateProps {
  initialTicketModulePermissions: TicketModulePermissionsMeOut | null
  children: React.ReactNode
}

export function DeveloperRoleGate({
  initialTicketModulePermissions,
  children,
}: DeveloperRoleGateProps) {
  const router = useRouter()
  const { permissions, resolved } = useResolvedTicketModulePermissions(
    initialTicketModulePermissions,
  )
  const isDeveloper = resolved && permissions?.role === 'Desenvolvedor'

  useEffect(() => {
    if (!resolved) return
    if (permissions?.role !== 'Desenvolvedor') {
      router.replace('/forbidden')
    }
  }, [permissions, resolved, router])

  if (!resolved) {
    return (
      <div
        className="page-content flex items-center justify-center"
        role="status"
        aria-label="Verificando permissões"
      >
        <Spinner className="size-6" />
      </div>
    )
  }

  if (!isDeveloper) {
    return null
  }

  return <>{children}</>
}
