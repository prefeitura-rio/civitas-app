'use server'

import { cookies } from 'next/headers'

import { persistTicketModulePermissions } from '@/auth/persist-ticket-permissions'
import { getSessionCookieName, validateAndRefreshSession } from '@/auth/session'
import { config } from '@/config'

export async function acceptTermsAction() {
  const sessionValue = cookies().get(getSessionCookieName())?.value
  const result = await validateAndRefreshSession(sessionValue, false, false)

  if (!result.session) {
    return {
      success: false,
      message: 'Sessão expirada. Entre novamente.',
    }
  }

  const response = await fetch(`${config.apiUrl}/terms-of-use/accept`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${result.session.accessToken}`,
      'X-Civitas-Session-Id': result.session.sessionId,
    },
    cache: 'no-store',
  })

  if (!response.ok) {
    return {
      success: false,
      message: 'Não foi possível registrar o aceite.',
    }
  }

  const maxAge = Math.max(
    1,
    Math.floor((result.session.accessTokenExpiresAt - Date.now()) / 1000),
  )
  await persistTicketModulePermissions(
    result.session.accessToken,
    result.session.sessionId,
    maxAge,
  )

  return { success: true, message: null }
}
