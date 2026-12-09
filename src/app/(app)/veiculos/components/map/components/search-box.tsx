import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import type { Feature } from 'geojson'
import { Search, X } from 'lucide-react'
import {
  type Dispatch,
  type KeyboardEvent,
  memo,
  type SetStateAction,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useDebounce } from '@/hooks/use-debounce'
import { getPlaces } from '@/http/mapbox/get-places'
import { getReversePlaces } from '@/http/mapbox/get-reverse-places'
import { cn } from '@/lib/utils'
import type { Camera, CollectionPoint } from '@/models/entities'
import type { AddressMarker, SetViewportProps } from '@/models/utils'
import { useMapStore } from '@/stores/use-map-store'
import { getCoincidentPointOffsets } from '@/utils/coincident-point-offsets'
import {
  getCameraOrigin,
  getCollectionPointOrigin,
} from '@/utils/collection-point-origin'
import { parseCoordinates } from '@/utils/coordinate-parser'

const searchFormSchema = z.object({
  address: z.string().min(1),
})

type SearchForm = z.infer<typeof searchFormSchema>
type EquipmentSuggestion = {
  code: string
  location: string | null
  origin: string
  type: 'LPR' | 'Câmera'
  equipment: CollectionPoint | Camera
  position: [number, number]
}
type ValidPlaceSuggestion = {
  feature: Feature
  address: string
  longitude: number
  latitude: number
}

const EMPTY_PLACES: ValidPlaceSuggestion[] = []
const noop = () => {}

function parseFiniteCoordinate(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function getFeatureCoordinates(feature: Feature): [number, number] | null {
  const propCoords = feature.properties?.coordinates
  if (propCoords && typeof propCoords === 'object') {
    const lon = parseFiniteCoordinate(
      (propCoords as { longitude?: unknown }).longitude,
    )
    const lat = parseFiniteCoordinate(
      (propCoords as { latitude?: unknown }).latitude,
    )
    if (lon !== null && lat !== null) {
      return [lon, lat]
    }
  }

  if (
    feature.geometry?.type === 'Point' &&
    Array.isArray(feature.geometry.coordinates) &&
    feature.geometry.coordinates.length >= 2
  ) {
    const lon = parseFiniteCoordinate(feature.geometry.coordinates[0])
    const lat = parseFiniteCoordinate(feature.geometry.coordinates[1])
    if (lon !== null && lat !== null) {
      return [lon, lat]
    }
  }

  return null
}

function getPlaceLabel(
  feature: Feature,
  latitude: number,
  longitude: number,
): string {
  const candidates = [
    feature.properties?.full_address,
    feature.properties?.name,
    feature.properties?.place_formatted,
  ]
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate
    }
  }
  return `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`
}

interface SearchBoxProps {
  setAddressMarker: Dispatch<SetStateAction<AddressMarker | null>>
  isVisible: boolean
  setIsVisible: Dispatch<SetStateAction<boolean>>
  setViewport: (props: SetViewportProps) => void
  getProximity?: () => [number, number] | undefined
  onSubmit?: (props: SearchForm) => void
  placeHolder?: string
  radars?: CollectionPoint[]
  cameras?: Camera[]
  visibleRadars?: CollectionPoint[]
  visibleCameras?: Camera[]
  setSelectedRadar?: (radar: CollectionPoint | null) => void
  setSelectedCamera?: (camera: Camera | null) => void
  selectCamera?: (camera: Camera | null, clearRadar?: () => void) => void
}

export const SearchBox = memo(function SearchBox({
  isVisible,
  setAddressMarker,
  setIsVisible,
  setViewport,
  getProximity,
  onSubmit,
  radars,
  cameras,
  visibleRadars,
  visibleCameras,
  setSelectedRadar = noop,
  setSelectedCamera = noop,
  selectCamera = noop,
  placeHolder,
}: SearchBoxProps) {
  const [openSuggestions, setOpenSuggestions] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [isUserSearchActive, setIsUserSearchActive] = useState(false)

  const inputRef = useRef<HTMLInputElement | null>(null)
  const listboxId = useId()

  const hasEquipmentSupport =
    radars !== undefined ||
    cameras !== undefined ||
    visibleRadars !== undefined ||
    visibleCameras !== undefined
  const resolvedPlaceholder =
    placeHolder ??
    (hasEquipmentSupport
      ? 'Pesquise um endereço, equipamento ou coordenadas'
      : 'Pesquise um endereço ou coordenadas (ex: -22.808889, -43.413889)')

  const { watch, handleSubmit, register, reset, setValue } =
    useForm<SearchForm>({
      resolver: zodResolver(searchFormSchema),
      defaultValues: { address: '' },
    })

  const address = watch('address')
  const debouncedAddress = useDebounce(address, 400)

  const radarPositions = useMemo(
    () =>
      getCoincidentPointOffsets(radars ?? visibleRadars ?? [], (point) => [
        point.longitude,
        point.latitude,
      ]),
    [radars, visibleRadars],
  )

  const cameraPositions = useMemo(
    () =>
      getCoincidentPointOffsets(cameras ?? visibleCameras ?? [], (point) => [
        point.longitude,
        point.latitude,
      ]),
    [cameras, visibleCameras],
  )

  const equipmentSuggestions = useMemo<EquipmentSuggestion[]>(() => {
    const normalize = (code: string) =>
      code
        .trim()
        .replace(/^0+(?=.)/, '')
        .toUpperCase()
    const query = address?.trim()
    if (!query || parseCoordinates(query)) return []

    const matches = (code: string | null | undefined) =>
      !!code?.trim() && normalize(code) === normalize(query)

    return [
      ...(visibleRadars ?? radars ?? [])
        .filter((radar) => matches(radar.cetRioCode))
        .map<EquipmentSuggestion>((radar) => ({
          code: radar.cetRioCode,
          location: radar.location,
          origin: getCollectionPointOrigin(radar.company),
          type: 'LPR',
          equipment: radar,
          position: radarPositions.get(radar) ?? [
            radar.longitude,
            radar.latitude,
          ],
        })),
      ...(visibleCameras ?? cameras ?? [])
        .filter((camera) => matches(camera.code))
        .map<EquipmentSuggestion>((camera) => ({
          code: camera.code,
          location: camera.location,
          origin: getCameraOrigin(camera.sistemaOrigem),
          type: 'Câmera',
          equipment: camera,
          position: cameraPositions.get(camera) ?? [
            camera.longitude,
            camera.latitude,
          ],
        })),
    ]
  }, [
    address,
    radars,
    cameras,
    visibleRadars,
    visibleCameras,
    radarPositions,
    cameraPositions,
  ])

  const hasEquipmentSuggestions = equipmentSuggestions.length > 0
  const trimmedDebouncedAddress = debouncedAddress?.trim() ?? ''
  const activeGeocodeQuery =
    isUserSearchActive &&
    openSuggestions &&
    trimmedDebouncedAddress.length > 0 &&
    address === debouncedAddress &&
    !hasEquipmentSuggestions
      ? trimmedDebouncedAddress
      : null

  const activeCoordinates = useMemo(
    () => (activeGeocodeQuery ? parseCoordinates(activeGeocodeQuery) : null),
    [activeGeocodeQuery],
  )

  const activeProximity = useMemo<[number, number] | undefined>(() => {
    if (!activeGeocodeQuery || activeCoordinates) return undefined
    const coords = getProximity?.()
    if (
      Array.isArray(coords) &&
      coords.length === 2 &&
      Number.isFinite(coords[0]) &&
      Number.isFinite(coords[1])
    ) {
      return coords
    }
    return undefined
  }, [activeGeocodeQuery, activeCoordinates, getProximity])

  const proximityKey = useMemo(
    () =>
      activeProximity
        ? `${activeProximity[0].toFixed(2)},${activeProximity[1].toFixed(2)}`
        : null,
    [activeProximity],
  )

  const geocodeQuery = useQuery<ValidPlaceSuggestion[]>({
    queryKey: ['mapbox-search', activeGeocodeQuery, proximityKey],
    enabled: Boolean(activeGeocodeQuery),
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    retry: false,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      if (!activeGeocodeQuery) return []

      const data = activeCoordinates
        ? await getReversePlaces(
            activeCoordinates.latitude,
            activeCoordinates.longitude,
            signal,
          )
        : await getPlaces(activeGeocodeQuery, {
            signal,
            proximity: activeProximity,
          })

      const features = Array.isArray(data?.features) ? data.features : []

      return features.reduce<ValidPlaceSuggestion[]>((acc, feature) => {
        const normalizedFeature = activeCoordinates
          ? {
              ...feature,
              properties: {
                ...feature.properties,
                coordinates: activeCoordinates,
              },
            }
          : feature
        const coords = getFeatureCoordinates(normalizedFeature)
        if (!coords) return acc
        const [longitude, latitude] = coords
        acc.push({
          feature: normalizedFeature,
          address: getPlaceLabel(normalizedFeature, latitude, longitude),
          longitude,
          latitude,
        })
        return acc
      }, [])
    },
  })

  const validPlaces = useMemo(
    () =>
      activeGeocodeQuery ? (geocodeQuery.data ?? EMPTY_PLACES) : EMPTY_PLACES,
    [activeGeocodeQuery, geocodeQuery.data],
  )

  const isSearching = Boolean(activeGeocodeQuery) && geocodeQuery.isFetching
  const searchMessage = useMemo(() => {
    if (!activeGeocodeQuery || geocodeQuery.isFetching) return null
    if (geocodeQuery.isError) {
      return 'Não foi possível buscar endereços. Tente novamente.'
    }
    if (geocodeQuery.isSuccess && validPlaces.length === 0) {
      return 'Nenhum endereço encontrado.'
    }
    return null
  }, [
    activeGeocodeQuery,
    geocodeQuery.isError,
    geocodeQuery.isFetching,
    geocodeQuery.isSuccess,
    validPlaces.length,
  ])

  const hasSuggestions =
    hasEquipmentSuggestions ||
    validPlaces.length > 0 ||
    !!searchMessage ||
    isSearching
  const totalOptions = hasEquipmentSuggestions
    ? equipmentSuggestions.length
    : validPlaces.length
  const activeOptionId =
    openSuggestions && activeIndex >= 0 && activeIndex < totalOptions
      ? `${listboxId}-option-${activeIndex}`
      : undefined

  useEffect(() => {
    setActiveIndex(-1)
  }, [address, equipmentSuggestions, validPlaces])

  useEffect(() => {
    if (openSuggestions && activeOptionId) {
      document
        .getElementById(activeOptionId)
        ?.scrollIntoView?.({ block: 'nearest' })
    }
  }, [activeOptionId, openSuggestions])

  function selectEquipment(equipment: EquipmentSuggestion) {
    setIsUserSearchActive(false)
    setValue('address', equipment.code)
    setViewport({
      zoom: 18,
      longitude: equipment.position[0],
      latitude: equipment.position[1],
    })
    setAddressMarker(null)
    setIsVisible(false)
    setOpenSuggestions(false)
    setActiveIndex(-1)
    if (equipment.type === 'LPR') {
      useMapStore
        .getState()
        .setRadarInfoMode(equipment.equipment as CollectionPoint)
      setSelectedCamera(null)
    } else {
      selectCamera(equipment.equipment as Camera, () => {
        setSelectedRadar(null)
        useMapStore.getState().setRadarInfoMode(null)
      })
    }
  }

  function selectPlace(place: ValidPlaceSuggestion) {
    setIsUserSearchActive(false)
    setValue('address', place.address)
    setViewport({
      zoom: 14.15,
      longitude: place.longitude,
      latitude: place.latitude,
    })
    setAddressMarker({
      longitude: place.longitude,
      latitude: place.latitude,
    })
    setIsVisible(true)
    setOpenSuggestions(false)
    setActiveIndex(-1)
  }

  function handleClear() {
    setIsUserSearchActive(false)
    reset({ address: '' })
    setAddressMarker(null)
    setIsVisible(false)
    setOpenSuggestions(false)
    setActiveIndex(-1)
    inputRef.current?.focus()
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      if (totalOptions === 0) return
      event.preventDefault()
      setOpenSuggestions(true)
      setActiveIndex((prev) =>
        prev < 0 || prev >= totalOptions - 1 ? 0 : prev + 1,
      )
      return
    }

    if (event.key === 'ArrowUp') {
      if (totalOptions === 0) return
      event.preventDefault()
      setOpenSuggestions(true)
      setActiveIndex((prev) => (prev <= 0 ? totalOptions - 1 : prev - 1))
      return
    }

    if (event.key === 'Escape') {
      setOpenSuggestions(false)
      setActiveIndex(-1)
    }
  }

  const { ref: registerAddressRef, ...addressFieldProps } = register(
    'address',
    {
      onChange: () => {
        setIsUserSearchActive(true)
        setOpenSuggestions(true)
        setActiveIndex(-1)
      },
    },
  )

  const showClearButton = Boolean(address?.trim()) || isVisible

  return (
    <Card className="w-full">
      <form
        onSubmit={handleSubmit((values) => {
          if (openSuggestions && activeIndex >= 0) {
            if (hasEquipmentSuggestions && equipmentSuggestions[activeIndex]) {
              selectEquipment(equipmentSuggestions[activeIndex])
              return
            }
            if (!hasEquipmentSuggestions && validPlaces[activeIndex]) {
              selectPlace(validPlaces[activeIndex])
              return
            }
          }

          if (equipmentSuggestions.length === 1) {
            selectEquipment(equipmentSuggestions[0])
          } else if (hasEquipmentSuggestions) {
            setOpenSuggestions(true)
          } else if (validPlaces.length === 1) {
            selectPlace(validPlaces[0])
          } else if (validPlaces.length > 1) {
            setOpenSuggestions(true)
          } else {
            onSubmit?.(values)
          }
        })}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setOpenSuggestions(false)
            setActiveIndex(-1)
          }
        }}
      >
        <div
          className={cn(
            'relative flex w-full items-center rounded-md [&:has(>input:focus-visible)]:ring-2 [&:has(>input:focus-visible)]:ring-ring [&:has(>input:focus-visible)]:ring-offset-1 [&:has(>input:focus-visible)]:ring-offset-background',
            hasSuggestions && openSuggestions && 'rounded-b-none',
          )}
        >
          <Search
            className="absolute left-2 h-4 w-4 text-foreground/75"
            aria-hidden="true"
          />
          <Input
            {...addressFieldProps}
            ref={(element) => {
              registerAddressRef(element)
              inputRef.current = element
            }}
            role="combobox"
            aria-label={resolvedPlaceholder}
            aria-expanded={openSuggestions && totalOptions > 0}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeOptionId}
            placeholder={resolvedPlaceholder}
            className={cn(
              'pl-8 pr-8 focus-visible:ring-0 focus-visible:ring-offset-0',
              !hasSuggestions || !openSuggestions ? '' : 'rounded-b-none',
            )}
            autoComplete="off"
            onFocus={() => setOpenSuggestions(true)}
            onKeyDown={handleInputKeyDown}
          />
          {showClearButton && (
            <Button
              type="button"
              aria-label="Limpar busca"
              className="absolute right-2 h-5 w-5 p-0"
              variant="ghost"
              onClick={handleClear}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </div>
        <div
          className={cn(
            'flex max-h-80 flex-col overflow-y-auto p-1',
            !openSuggestions || !hasSuggestions ? 'hidden' : '',
          )}
        >
          {!hasEquipmentSuggestions && isSearching && (
            <p role="status" className="px-2 py-2 text-sm text-foreground/75">
              Buscando endereços...
            </p>
          )}
          {!hasEquipmentSuggestions && !isSearching && searchMessage && (
            <p role="status" className="px-2 py-2 text-sm text-foreground/75">
              {searchMessage}
            </p>
          )}
          <div
            id={listboxId}
            role="listbox"
            aria-label="Sugestões de busca"
            className={cn(
              'flex flex-col',
              !openSuggestions || totalOptions === 0 ? 'hidden' : '',
            )}
          >
            {hasEquipmentSuggestions && (
              <div role="group" aria-label="Equipamentos encontrados">
                <p
                  aria-hidden="true"
                  className="px-2 py-1 text-xs font-semibold text-foreground/75"
                >
                  Equipamentos ({equipmentSuggestions.length})
                </p>
                {equipmentSuggestions.map((equipment, index) => {
                  const isActive = activeIndex === index
                  return (
                    <button
                      key={`${equipment.type}-${equipment.origin}-${equipment.code}-${index}`}
                      id={`${listboxId}-option-${index}`}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      className={cn(
                        'group flex w-full flex-col rounded-lg p-2 text-left transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus-visible:outline-none',
                        isActive && 'bg-accent text-accent-foreground',
                      )}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => selectEquipment(equipment)}
                    >
                      <span className="break-words text-sm font-medium">
                        {equipment.code} · {equipment.type} · {equipment.origin}
                      </span>
                      <span
                        className={cn(
                          'break-words text-xs text-foreground/75 group-hover:text-accent-foreground/90 group-focus:text-accent-foreground/90 group-focus-visible:text-accent-foreground/90',
                          isActive && 'text-accent-foreground/90',
                        )}
                      >
                        {equipment.location || 'Endereço não informado'}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
            {!hasEquipmentSuggestions &&
              validPlaces.map((place, index) => {
                const isActive = activeIndex === index
                return (
                  <button
                    key={`${place.address}-${place.latitude}-${place.longitude}-${index}`}
                    id={`${listboxId}-option-${index}`}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    className={cn(
                      'group flex w-full flex-col rounded-lg p-2 text-left transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus-visible:outline-none',
                      isActive && 'bg-accent text-accent-foreground',
                    )}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => selectPlace(place)}
                  >
                    <span className="break-words text-sm font-medium">
                      {place.address}
                    </span>
                    <span
                      className={cn(
                        'break-words text-xs text-foreground/75 group-hover:text-accent-foreground/90 group-focus:text-accent-foreground/90 group-focus-visible:text-accent-foreground/90',
                        isActive && 'text-accent-foreground/90',
                      )}
                    >
                      Lat: {place.latitude.toFixed(6)}, Lon:{' '}
                      {place.longitude.toFixed(6)}
                    </span>
                  </button>
                )
              })}
          </div>
        </div>
      </form>
    </Card>
  )
})
