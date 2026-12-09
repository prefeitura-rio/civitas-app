import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'

import {
  dismissApiOutageBanner,
  getApiOutageServerSnapshot,
  getApiOutageSnapshot,
  isTransientApiError,
  isTransientHttpStatus,
  reportApiOutage,
  reportApiRecovered,
  resetApiOutageStore,
  subscribeApiOutage,
} from '@/lib/api-outage-store'

function makeAxiosError({
  status,
  code = 'ERR_BAD_RESPONSE',
  withoutResponse = false,
}: {
  status?: number
  code?: string
  withoutResponse?: boolean
}) {
  const config = {} as InternalAxiosRequestConfig
  const response = withoutResponse
    ? undefined
    : {
        data: {},
        status: status ?? 500,
        statusText: '',
        headers: {},
        config,
      }

  return new AxiosError('Request failed', code, config, null, response)
}

describe('api-outage-store', () => {
  beforeEach(() => {
    resetApiOutageStore()
  })

  afterEach(() => {
    resetApiOutageStore()
  })

  it('starts healthy with stable snapshot references for useSyncExternalStore', () => {
    const first = getApiOutageSnapshot()
    const second = getApiOutageSnapshot()
    const serverFirst = getApiOutageServerSnapshot()
    const serverSecond = getApiOutageServerSnapshot()

    expect(first).toEqual({ isOutageActive: false, isDismissed: false })
    expect(first).toBe(second)
    expect(serverFirst).toEqual({ isOutageActive: false, isDismissed: false })
    expect(serverFirst).toBe(serverSecond)
  })

  it('activates on reportApiOutage and clears on reportApiRecovered', () => {
    const listener = jest.fn()
    const unsubscribe = subscribeApiOutage(listener)

    reportApiOutage()
    expect(getApiOutageSnapshot()).toEqual({
      isOutageActive: true,
      isDismissed: false,
    })
    expect(listener).toHaveBeenCalledTimes(1)

    reportApiRecovered()
    expect(getApiOutageSnapshot()).toEqual({
      isOutageActive: false,
      isDismissed: false,
    })
    expect(listener).toHaveBeenCalledTimes(2)

    reportApiRecovered()
    expect(listener).toHaveBeenCalledTimes(2)

    unsubscribe()
  })

  it('keeps banner dismissed during repeated outage reports until recovery, then shows again on new outage', () => {
    const listener = jest.fn()
    const unsubscribe = subscribeApiOutage(listener)

    reportApiOutage()
    expect(listener).toHaveBeenCalledTimes(1)

    dismissApiOutageBanner()
    expect(getApiOutageSnapshot()).toEqual({
      isOutageActive: true,
      isDismissed: true,
    })
    expect(listener).toHaveBeenCalledTimes(2)

    // Nova falha durante a mesma queda não reabre o banner fechado manualmente
    reportApiOutage()
    expect(getApiOutageSnapshot()).toEqual({
      isOutageActive: true,
      isDismissed: true,
    })
    expect(listener).toHaveBeenCalledTimes(2)

    // Dismiss repetido não notifica novamente
    dismissApiOutageBanner()
    expect(listener).toHaveBeenCalledTimes(2)

    // Recuperou e caiu de novo: volta a exibir o aviso
    reportApiRecovered()
    expect(getApiOutageSnapshot()).toEqual({
      isOutageActive: false,
      isDismissed: false,
    })
    expect(listener).toHaveBeenCalledTimes(3)

    reportApiOutage()
    expect(getApiOutageSnapshot()).toEqual({
      isOutageActive: true,
      isDismissed: false,
    })
    expect(listener).toHaveBeenCalledTimes(4)

    unsubscribe()
  })

  it('ignores dismissApiOutageBanner when no outage is active and stops notifying after unsubscribe', () => {
    const listener = jest.fn()
    const unsubscribe = subscribeApiOutage(listener)

    dismissApiOutageBanner()
    expect(getApiOutageSnapshot()).toEqual({
      isOutageActive: false,
      isDismissed: false,
    })
    expect(listener).not.toHaveBeenCalled()

    unsubscribe()
    reportApiOutage()
    expect(listener).not.toHaveBeenCalled()
  })

  describe('isTransientHttpStatus', () => {
    it.each([
      [502, true],
      [503, true],
      [504, true],
      [200, false],
      [400, false],
      [401, false],
      [403, false],
      [404, false],
      [500, false],
      [undefined, false],
    ])('status %s -> %s', (status, expected) => {
      expect(isTransientHttpStatus(status)).toBe(expected)
    })
  })

  describe('isTransientApiError', () => {
    it('returns true for AxiosError with status 502, 503, 504 or without response', () => {
      expect(isTransientApiError(makeAxiosError({ status: 502 }))).toBe(true)
      expect(isTransientApiError(makeAxiosError({ status: 503 }))).toBe(true)
      expect(isTransientApiError(makeAxiosError({ status: 504 }))).toBe(true)
      expect(
        isTransientApiError(
          makeAxiosError({ withoutResponse: true, code: 'ERR_NETWORK' }),
        ),
      ).toBe(true)
    })

    it('returns false for 400, 401, 403, 404, 500 and non-Axios errors', () => {
      expect(isTransientApiError(makeAxiosError({ status: 400 }))).toBe(false)
      expect(isTransientApiError(makeAxiosError({ status: 401 }))).toBe(false)
      expect(isTransientApiError(makeAxiosError({ status: 403 }))).toBe(false)
      expect(isTransientApiError(makeAxiosError({ status: 404 }))).toBe(false)
      expect(isTransientApiError(makeAxiosError({ status: 500 }))).toBe(false)
      expect(isTransientApiError(new Error('unexpected'))).toBe(false)
      expect(isTransientApiError(null)).toBe(false)
    })

    it('returns false for canceled or aborted requests', () => {
      expect(
        isTransientApiError(
          makeAxiosError({ withoutResponse: true, code: 'ERR_CANCELED' }),
        ),
      ).toBe(false)
      expect(isTransientApiError(new axios.Cancel('canceled'))).toBe(false)

      const abortError = new DOMException('aborted', 'AbortError')
      expect(isTransientApiError(abortError)).toBe(false)

      const canceledError = new Error('canceled')
      canceledError.name = 'CanceledError'
      expect(isTransientApiError(canceledError)).toBe(false)
    })
  })
})
