/**
 * @jest-environment node
 *
 * Destino dos Server Components que descobrem uma sessão morta. Um layout não grava cookies: se só redirecionasse
 * para /auth/sign-in, o layout de /auth veria o cookie ainda válido e mandaria de volta para / (loop).
 */
import { GET } from '@/app/api/auth/session-expired/route'

describe('GET /api/auth/session-expired', () => {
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
