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
  expect(url.searchParams.has('bbox')).toBe(false)
  expect(url.searchParams.has('country')).toBe(false)
})
