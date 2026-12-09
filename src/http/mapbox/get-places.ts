import axios from 'axios'
import type { FeatureCollection } from 'geojson'

import { config } from '@/config'

export async function getPlaces(query: string, signal?: AbortSignal) {
  const response = await axios.get<FeatureCollection>(
    `https://api.mapbox.com/search/geocode/v6/forward?q=${encodeURIComponent(query)}&proximity=ip&access_token=${config.mapboxAccessToken}`,
    { signal, timeout: 10000 },
  )

  return response.data
}
