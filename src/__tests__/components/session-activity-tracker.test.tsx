import { act, fireEvent, render, waitFor } from '@testing-library/react'

import { SessionActivityTracker } from '@/components/custom/session-activity-tracker'
import {
  getApiOutageSnapshot,
  resetApiOutageStore,
} from '@/lib/api-outage-store'
import { redirectToSignIn } from '@/lib/session-redirect'

jest.mock('@/lib/session-redirect', () => ({ redirectToSignIn: jest.fn() }))

const originalFetch = global.fetch

function mockTouch(status: number, body: unknown) {
  const mock = jest.fn(async () => ({
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  }))
  global.fetch = mock as unknown as typeof fetch
  return mock
}

describe('SessionActivityTracker', () => {
  beforeEach(() => {
    resetApiOutageStore()
  })

  afterEach(() => {
    jest.useRealTimers()
    global.fetch = originalFetch
    resetApiOutageStore()
    jest.clearAllMocks()
  })

  it('encerra o login pelo fluxo comum, com o motivo, quando a sessão acabou', async () => {
    const mock = mockTouch(401, {
      authenticated: false,
      code: 'user_deactivated',
    })

    render(<SessionActivityTracker />)

    await waitFor(() =>
      expect(redirectToSignIn).toHaveBeenCalledWith('user_deactivated'),
    )
    expect(mock).toHaveBeenCalledWith(
      '/api/auth/session-touch',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('não mexe no login quando a sessão continua válida', async () => {
    const mock = mockTouch(200, { authenticated: true })

    render(<SessionActivityTracker />)

    await waitFor(() => expect(mock).toHaveBeenCalled())
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(redirectToSignIn).not.toHaveBeenCalled()
  })

  it('não desloga em 503 e retenta após cooldown curto de 30s na próxima interação', async () => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2024-06-01T12:00:00.000Z'))

    const mock = jest
      .fn()
      .mockResolvedValueOnce({
        status: 503,
        ok: false,
        json: async () => ({ authenticated: true, unavailable: true }),
      })
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        json: async () => ({ authenticated: true, refreshed: false }),
      })
    global.fetch = mock as unknown as typeof fetch

    render(<SessionActivityTracker />)
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(mock).toHaveBeenCalledTimes(1)
    expect(redirectToSignIn).not.toHaveBeenCalled()
    expect(getApiOutageSnapshot()).toEqual({
      isOutageActive: true,
      isDismissed: false,
    })

    await act(async () => {
      jest.advanceTimersByTime(20_000)
      fireEvent.click(document)
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(mock).toHaveBeenCalledTimes(1)

    await act(async () => {
      jest.advanceTimersByTime(15_000)
      fireEvent.click(document)
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(mock).toHaveBeenCalledTimes(2)
    expect(mock).toHaveBeenLastCalledWith(
      '/api/auth/session-touch',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(redirectToSignIn).not.toHaveBeenCalled()
    expect(getApiOutageSnapshot()).toEqual({
      isOutageActive: false,
      isDismissed: false,
    })
  })

  it('não desloga em erro de rede e retenta após cooldown curto de 30s na próxima interação', async () => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2024-06-01T12:00:00.000Z'))

    const mock = jest
      .fn()
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        json: async () => ({ authenticated: true, refreshed: false }),
      })
    global.fetch = mock as unknown as typeof fetch

    render(<SessionActivityTracker />)
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(mock).toHaveBeenCalledTimes(1)
    expect(redirectToSignIn).not.toHaveBeenCalled()
    expect(getApiOutageSnapshot().isOutageActive).toBe(true)

    await act(async () => {
      jest.advanceTimersByTime(20_000)
      fireEvent.click(document)
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(mock).toHaveBeenCalledTimes(1)

    await act(async () => {
      jest.advanceTimersByTime(15_000)
      fireEvent.click(document)
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(mock).toHaveBeenCalledTimes(2)
    expect(redirectToSignIn).not.toHaveBeenCalled()
    expect(getApiOutageSnapshot().isOutageActive).toBe(false)
  })

  it('mantém o intervalo de 5 minutos após um touch bem-sucedido', async () => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2024-06-01T12:00:00.000Z'))

    const mock = mockTouch(200, { authenticated: true, refreshed: false })

    render(<SessionActivityTracker />)
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(mock).toHaveBeenCalledTimes(1)

    await act(async () => {
      jest.advanceTimersByTime(4 * 60 * 1000)
      fireEvent.click(document)
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(mock).toHaveBeenCalledTimes(1)

    await act(async () => {
      jest.advanceTimersByTime(60 * 1000)
      fireEvent.click(document)
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(mock).toHaveBeenCalledTimes(2)
  })
})
