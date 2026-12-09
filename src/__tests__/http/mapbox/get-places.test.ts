import axios from 'axios'

import { getPlaces } from '@/http/mapbox/get-places'

jest.mock('axios')
jest.mock('@/config', () => ({ config: { mapboxAccessToken: 'test-token' } }))

const mockedAxios = axios as jest.Mocked<typeof axios>
beforeEach(() => {
  jest.clearAllMocks()
  mockedAxios.get.mockResolvedValue({
    data: { type: 'FeatureCollection', features: [] },
  })
})

it('encodes the query with default limit=5, language=pt, proximity=ip and without bbox or country', async () => {
  await getPlaces('Rua A & B')
  const url = new URL(mockedAxios.get.mock.calls[0][0])
  expect(url.origin + url.pathname).toBe(
    'https://api.mapbox.com/search/geocode/v6/forward',
  )
  expect(url.searchParams.get('q')).toBe('Rua A & B')
  expect(url.searchParams.get('proximity')).toBe('ip')
  expect(url.searchParams.get('limit')).toBe('5')
  expect(url.searchParams.get('language')).toBe('pt')
  expect(url.searchParams.get('access_token')).toBe('test-token')
  expect(url.searchParams.has('bbox')).toBe(false)
  expect(url.searchParams.has('country')).toBe(false)
})

it('encodes special characters like # and % and supports direct AbortSignal for backwards compatibility', async () => {
  const controller = new AbortController()
  await getPlaces('Av. Brasil #100 50%', controller.signal)

  expect(mockedAxios.get).toHaveBeenCalledWith(expect.any(String), {
    signal: controller.signal,
    timeout: 10000,
  })
  const url = new URL(mockedAxios.get.mock.calls[0][0])
  expect(url.searchParams.get('q')).toBe('Av. Brasil #100 50%')
  expect(url.searchParams.get('proximity')).toBe('ip')
  expect(url.searchParams.get('limit')).toBe('5')
  expect(url.searchParams.get('language')).toBe('pt')
  expect(url.searchParams.get('access_token')).toBe('test-token')
  expect(url.searchParams.has('bbox')).toBe(false)
  expect(url.searchParams.has('country')).toBe(false)
})

it('uses [lon, lat] proximity and custom options when finite coordinates are provided', async () => {
  const controller = new AbortController()
  await getPlaces('Praça Mauá', {
    signal: controller.signal,
    proximity: [-43.1729, -22.9068],
    limit: 8,
    language: 'en',
  })

  expect(mockedAxios.get).toHaveBeenCalledWith(expect.any(String), {
    signal: controller.signal,
    timeout: 10000,
  })
  const url = new URL(mockedAxios.get.mock.calls[0][0])
  expect(url.searchParams.get('q')).toBe('Praça Mauá')
  expect(url.searchParams.get('proximity')).toBe('-43.1729,-22.9068')
  expect(url.searchParams.get('limit')).toBe('8')
  expect(url.searchParams.get('language')).toBe('en')
  expect(url.searchParams.has('bbox')).toBe(false)
  expect(url.searchParams.has('country')).toBe(false)
})

it('falls back to proximity=ip when proximity contains non-finite coordinates', async () => {
  await getPlaces('Centro', {
    proximity: [Number.NaN, -22.9],
  })

  const firstUrl = new URL(mockedAxios.get.mock.calls[0][0])
  expect(firstUrl.searchParams.get('proximity')).toBe('ip')
  expect(firstUrl.searchParams.get('limit')).toBe('5')
  expect(firstUrl.searchParams.get('language')).toBe('pt')

  await getPlaces('Centro', {
    proximity: [Number.POSITIVE_INFINITY, -22.9],
  })

  const secondUrl = new URL(mockedAxios.get.mock.calls[1][0])
  expect(secondUrl.searchParams.get('proximity')).toBe('ip')
})

it.each([0, Number.NaN, -2, 11, 2.5])(
  'falls back to limit=5 when limit is invalid (%s)',
  async (invalidLimit) => {
    await getPlaces('Centro', { limit: invalidLimit })

    const url = new URL(mockedAxios.get.mock.calls[0][0])
    expect(url.searchParams.get('limit')).toBe('5')
  },
)
