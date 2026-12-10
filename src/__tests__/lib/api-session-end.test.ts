import { AxiosError, type InternalAxiosRequestConfig } from 'axios'

import { api } from '@/lib/api'
import {
  getApiOutageSnapshot,
  resetApiOutageStore,
} from '@/lib/api-outage-store'
import { redirectToSignIn } from '@/lib/session-redirect'

jest.mock('@/lib/session-redirect', () => ({ redirectToSignIn: jest.fn() }))

// O Blob do jsdom não tem text() (os navegadores têm).
if (!Blob.prototype.text) {
  Blob.prototype.text = function text(this: Blob) {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(reader.error)
      reader.readAsText(this)
    })
  }
}

const originalAdapter = api.defaults.adapter

function respondWith(status: number, data: unknown) {
  api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    throw new AxiosError('failed', 'ERR_BAD_REQUEST', config, null, {
      data,
      status,
      statusText: '',
      headers: {},
      config,
    })
  }
}

function respondWithOk(data: unknown = { ok: true }) {
  api.defaults.adapter = async (config: InternalAxiosRequestConfig) => ({
    data,
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
  })
}

function failWith(code: string) {
  api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    throw new AxiosError('failed', code, config)
  }
}

const jsonBlob = (body: unknown) =>
  new Blob([JSON.stringify(body)], { type: 'application/json' })

/** Espera o interceptor ler o corpo sem prender o teste na promise do redirect. */
async function settle(promise: Promise<unknown>) {
  await Promise.race([
    promise.catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 2_000)),
  ])
}

describe('api: fim de sessão em respostas binárias', () => {
  beforeEach(() => {
    resetApiOutageStore()
  })

  afterEach(() => {
    api.defaults.adapter = originalAdapter
    resetApiOutageStore()
    jest.clearAllMocks()
    window.history.replaceState(null, '', '/')
  })

  it('403 user_deactivated num download (corpo Blob) encerra o login com o motivo', async () => {
    respondWith(403, jsonBlob({ code: 'user_deactivated' }))

    await settle(api.get('/arquivo', { responseType: 'blob' }))

    expect(redirectToSignIn).toHaveBeenCalledWith('user_deactivated')
    expect(window.location.pathname).not.toBe('/forbidden')
  })

  it('403 comum num download continua sendo falta de permissão', async () => {
    respondWith(403, jsonBlob({ detail: 'Sem permissão' }))

    await settle(api.get('/arquivo', { responseType: 'blob' }))

    expect(redirectToSignIn).not.toHaveBeenCalled()
  })

  it('Blob que não é JSON não derruba o login', async () => {
    respondWith(403, new Blob(['%PDF-1.7'], { type: 'application/pdf' }))

    await settle(api.get('/arquivo', { responseType: 'blob' }))

    expect(redirectToSignIn).not.toHaveBeenCalled()
  })

  it('403 user_deactivated em JSON segue encerrando o login', async () => {
    respondWith(403, { code: 'user_deactivated' })

    await settle(api.get('/dados'))

    expect(redirectToSignIn).toHaveBeenCalledWith('user_deactivated')
  })

  it('503 ativa api-outage-store sem encerrar sessão e 200 subsequente limpa o estado', async () => {
    respondWith(503, { detail: 'service unavailable' })

    await expect(api.get('/dados')).rejects.toThrow()
    expect(redirectToSignIn).not.toHaveBeenCalled()
    expect(getApiOutageSnapshot()).toEqual({
      isOutageActive: true,
      isDismissed: false,
    })

    respondWithOk({ ok: true })
    await expect(api.get('/dados')).resolves.toMatchObject({ status: 200 })
    expect(getApiOutageSnapshot()).toEqual({
      isOutageActive: false,
      isDismissed: false,
    })
  })

  it('erro de rede ativa api-outage-store, mas 500 e ERR_CANCELED não ativam', async () => {
    respondWith(500, { detail: 'internal error' })
    await expect(api.get('/dados')).rejects.toThrow()
    expect(getApiOutageSnapshot().isOutageActive).toBe(false)

    failWith('ERR_CANCELED')
    await expect(api.get('/dados')).rejects.toThrow()
    expect(getApiOutageSnapshot().isOutageActive).toBe(false)

    failWith('ERR_NETWORK')
    await expect(api.get('/dados')).rejects.toThrow()
    expect(getApiOutageSnapshot().isOutageActive).toBe(true)
  })
})
