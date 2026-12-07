import { cookies } from 'next/headers'

import { config } from '@/config'
import {
  TICKET_MODULE_PERMISSIONS_COOKIE,
  TICKET_MODULE_PERMISSIONS_PATH,
} from '@/http/tickets/ticket-module-permissions-me'

export async function persistTicketModulePermissions(
  accessToken: string,
  sessionId: string,
  maxAge: number,
) {
  try {
    const response = await fetch(
      `${config.apiUrl}/${TICKET_MODULE_PERMISSIONS_PATH}`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'X-Civitas-Session-Id': sessionId,
          Accept: 'application/json',
        },
        cache: 'no-store',
      },
    )

    if (!response.ok) {
      return
    }

    cookies().set(TICKET_MODULE_PERMISSIONS_COOKIE, await response.text(), {
      path: '/',
      maxAge,
    })
  } catch {
    // O login e o aceite seguem mesmo se as permissões de chamados não responderem.
  }
}
