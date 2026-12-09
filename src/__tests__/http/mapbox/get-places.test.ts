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

it('encodes the query without restricting bounds or country', async () => {
  await getPlaces('Rua A & B')
  const url = new URL(mockedAxios.get.mock.calls[0][0])
  expect(url.searchParams.get('q')).toBe('Rua A & B')
  expect(url.searchParams.get('proximity')).toBe('ip')
  expect(url.searchParams.has('bbox')).toBe(false)
  expect(url.searchParams.has('country')).toBe(false)
})

it('encodes special characters like # and % and forwards signal and timeout', async () => {
  const controller = new AbortController()
  await getPlaces('Av. Brasil #100 50%', controller.signal)

  expect(mockedAxios.get).toHaveBeenCalledWith(
    'https://api.mapbox.com/search/geocode/v6/forward?q=Av.%20Brasil%20%23100%2050%25&proximity=ip&access_token=test-token',
    { signal: controller.signal, timeout: 10000 },
  )
  const url = new URL(mockedAxios.get.mock.calls[0][0])
  expect(url.searchParams.get('q')).toBe('Av. Brasil #100 50%')
  expect(url.searchParams.has('bbox')).toBe(false)
  expect(url.searchParams.has('country')).toBe(false)
})
