/**
 * @jest-environment node
 *
 * Destino dos Server Components que descobrem uma sessão morta. Um layout não grava cookies: se só redirecionasse
 * para /auth/sign-in, o layout de /auth veria o cookie ainda válido e mandaria de volta para / (loop).
 */
import { dynamic, GET } from '@/app/api/auth/session-expired/route'

describe('GET /api/auth/session-expired', () => {
  // Um GET que não lê o request é estático no Next 14: o `next build` o executaria (sem AUTH_SESSION_SECRET na
  // imagem) e serviria a mesma resposta guardada a todos.
  it('não é pré-renderizada no build', () => {
    expect(dynamic).toBe('force-dynamic')
  })

  it('apaga os cookies de sessão e redireciona para o login', async () => {
    const response = await GET()

    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe('/auth/sign-in')

    const cleared = response.cookies.getAll()
    for (const name of ['session', 'token']) {
      const cookie = cleared.find((c) => c.name === name)
      expect(cookie).toMatchObject({ value: '', maxAge: 0, path: '/' })
    }
  })
})
