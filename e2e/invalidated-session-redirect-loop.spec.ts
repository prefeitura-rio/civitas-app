import { type Browser, expect, test } from '@playwright/test'

// Regressão: com o cookie `session` ainda válido para o app, mas a sessão recusada pelo civitas-api (aqui, por um
// login mais novo do mesmo usuário: `session_invalidated`), abrir o app entrava num loop / <-> /auth/sign-in
// (ERR_TOO_MANY_REDIRECTS) até o usuário apagar os cookies. O esperado é cair no login, com o cookie apagado.

async function signIn(browser: Browser, baseURL: string) {
  const context = await browser.newContext({ baseURL })
  const page = await context.newPage()

  await page.goto('/auth/sign-in', { waitUntil: 'networkidle' })
  await page.getByLabel('Usuário').fill(process.env.TEST_USER!)
  await page.getByLabel('Senha').fill(process.env.TEST_PASSWORD!)
  await page.getByRole('button', { name: 'Login' }).click()
  await page.waitForURL((url) => !url.pathname.startsWith('/auth'), {
    waitUntil: 'commit',
  })

  const session = (await context.cookies()).find((c) => c.name === 'session')
  await context.close()

  expect(session, 'login não gravou o cookie session').toBeDefined()
  return session!.value
}

test('sessão recusada pela API leva ao login e apaga o cookie, sem loop', async ({
  browser,
  baseURL,
}) => {
  test.skip(
    !process.env.TEST_USER || !process.env.TEST_PASSWORD,
    'TEST_USER e TEST_PASSWORD devem estar definidos no .env.test',
  )
  test.setTimeout(120_000)

  const staleSession = await signIn(browser, baseURL!)
  // O segundo login troca a sessão ativa do usuário no civitas-api: a primeira passa a receber 401.
  await signIn(browser, baseURL!)

  const context = await browser.newContext({ baseURL })
  await context.addCookies([
    { name: 'session', value: staleSession, url: baseURL! },
  ])
  const page = await context.newPage()

  await page.goto('/')

  await expect(page).toHaveURL(/\/auth\/sign-in$/)
  await expect(page.getByRole('button', { name: 'Login' })).toBeVisible()
  const cookies = await context.cookies()
  expect(cookies.find((c) => c.name === 'session')).toBeUndefined()

  await context.close()
})
