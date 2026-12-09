import {
  getApiOutageSnapshot,
  reportApiOutage,
  resetApiOutageStore,
} from '@/lib/api-outage-store'
import {
  getRioNeighborhoodGeometry,
  request,
} from '@/modules/vehicle-intelligence/lib/api'

const originalFetch = global.fetch

describe('vehicle-intelligence api: outage reporting', () => {
  beforeEach(() => {
    resetApiOutageStore()
  })

  afterEach(() => {
    jest.useRealTimers()
    global.fetch = originalFetch
    resetApiOutageStore()
    jest.clearAllMocks()
  })

  it('marks outage active on 503 and clears it on subsequent 200', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        headers: new Headers(),
        json: async () => ({ detail: 'unavailable' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ items: [1] }),
      }) as unknown as typeof fetch

    await expect(request('/api/v1/test-outage-503')).rejects.toThrow()
    expect(getApiOutageSnapshot().isOutageActive).toBe(true)

    await expect(request('/api/v1/test-outage-200')).resolves.toEqual({
      items: [1],
    })
    expect(getApiOutageSnapshot().isOutageActive).toBe(false)
  })

  it('marks outage active on network error, but ignores 404/500 and abandoned AbortError', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        headers: new Headers(),
        json: async () => ({ detail: 'not found' }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        headers: new Headers(),
        json: async () => ({ detail: 'server error' }),
      })
      .mockRejectedValueOnce(
        new DOMException('Consulta substituída', 'AbortError'),
      )
      .mockRejectedValueOnce(
        new TypeError('Failed to fetch'),
      ) as unknown as typeof fetch

    await expect(request('/api/v1/test-404')).rejects.toThrow()
    expect(getApiOutageSnapshot().isOutageActive).toBe(false)

    await expect(request('/api/v1/test-500')).rejects.toThrow()
    expect(getApiOutageSnapshot().isOutageActive).toBe(false)

    await expect(request('/api/v1/test-abort')).rejects.toThrow()
    expect(getApiOutageSnapshot().isOutageActive).toBe(false)

    await expect(request('/api/v1/test-network')).rejects.toThrow()
    expect(getApiOutageSnapshot().isOutageActive).toBe(true)
  })

  it('does not clear an active outage when a static /data/ asset returns 200', async () => {
    reportApiOutage()

    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({ type: 'FeatureCollection', features: [] }),
    }) as unknown as typeof fetch

    await expect(getRioNeighborhoodGeometry()).resolves.toEqual({
      type: 'FeatureCollection',
      features: [],
    })
    expect(getApiOutageSnapshot().isOutageActive).toBe(true)
  })
})
