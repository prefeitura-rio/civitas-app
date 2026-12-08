import { NextResponse } from 'next/server'

import { clearSessionCookies } from '@/auth/session'

// Sem isto o Next 14 trata este GET (que não lê o request) como estático: executa-o no `next build`, onde não há
// AUTH_SESSION_SECRET, e serviria a mesma resposta guardada a todos.
export const dynamic = 'force-dynamic'

// Destino de SESSION_EXPIRED_PATH: apaga a sessão e leva ao login. GET porque chega por redirect de Server
// Component; sem conferência de origem, como um logout, porque só pode encerrar a sessão de quem a abre.
export function GET() {
  // Location relativo: atrás do proxy, request.url traz o host interno do pod.
  const response = new NextResponse(null, {
    status: 307,
    headers: { Location: '/auth/sign-in' },
  })

  for (const cookie of clearSessionCookies()) {
    response.cookies.set(cookie.name, cookie.value, cookie.options)
  }

  return response
}
