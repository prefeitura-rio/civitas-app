import axios from 'axios'
import type { FeatureCollection } from 'geojson'

import { config } from '@/config'

export interface GetPlacesOptions {
  signal?: AbortSignal
  proximity?: [number, number]
  limit?: number
  language?: string
}

function isAbortSignal(
  value: AbortSignal | GetPlacesOptions | undefined,
): value is AbortSignal {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value instanceof AbortSignal ||
      ('aborted' in value &&
        typeof (value as AbortSignal).aborted === 'boolean'))
  )
}

function formatProximity(proximity?: [number, number]): string {
  if (
    Array.isArray(proximity) &&
    proximity.length === 2 &&
    Number.isFinite(proximity[0]) &&
    Number.isFinite(proximity[1])
  ) {
    return `${proximity[0]},${proximity[1]}`
  }

  return 'ip'
}

export async function getPlaces(
  query: string,
  signalOrOptions?: AbortSignal | GetPlacesOptions,
) {
  const options: GetPlacesOptions = isAbortSignal(signalOrOptions)
    ? { signal: signalOrOptions }
    : (signalOrOptions ?? {})

  const limit =
    typeof options.limit === 'number' &&
    Number.isInteger(options.limit) &&
    options.limit >= 1 &&
    options.limit <= 10
      ? options.limit
      : 5

  const params = new URLSearchParams({
    q: query,
    proximity: formatProximity(options.proximity),
    limit: String(limit),
    language: options.language ?? 'pt',
    access_token: config.mapboxAccessToken,
  })

  const response = await axios.get<FeatureCollection>(
    `https://api.mapbox.com/search/geocode/v6/forward?${params.toString()}`,
    { signal: options.signal, timeout: 10000 },
  )

  return response.data
}
