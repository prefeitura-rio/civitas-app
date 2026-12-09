import axios from 'axios'
import type { FeatureCollection } from 'geojson'

import { config } from '@/config'

export async function getReversePlaces(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new Error('Invalid coordinates')
  }

  const response = await axios.get<FeatureCollection>(
    `https://api.mapbox.com/search/geocode/v6/reverse?longitude=${longitude}&latitude=${latitude}&access_token=${config.mapboxAccessToken}`,
    { signal, timeout: 10000 },
  )

  return response.data
}
