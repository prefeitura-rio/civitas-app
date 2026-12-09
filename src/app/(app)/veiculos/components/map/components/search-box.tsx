import { zodResolver } from '@hookform/resolvers/zod'
import axios from 'axios'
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

import { useDebounce } from '@/components/custom/multiselect-with-search'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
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

function isCanceledRequest(error: unknown, signal: AbortSignal) {
  if (signal.aborted || axios.isCancel(error)) return true
  const err = error as { name?: string; code?: string } | null
  return (
    err?.name === 'CanceledError' ||
    err?.name === 'AbortError' ||
    err?.code === 'ERR_CANCELED'
  )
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
  const [suggestions, setSuggestions] = useState<Feature[]>([])
  const [openSuggestions, setOpenSuggestions] = useState(false)
  const [searchMessage, setSearchMessage] = useState<string | null>(null)
  const [isSearching, setIsSearching] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)

  const shouldGeocodeRef = useRef(false)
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

  const validPlaces = useMemo<ValidPlaceSuggestion[]>(
    () =>
      suggestions.reduce<ValidPlaceSuggestion[]>((acc, feature) => {
        const coords = getFeatureCoordinates(feature)
        if (!coords) return acc
        const [longitude, latitude] = coords
        acc.push({
          feature,
          address: getPlaceLabel(feature, latitude, longitude),
          longitude,
          latitude,
        })
        return acc
      }, []),
    [suggestions],
  )

  const hasEquipmentSuggestions = equipmentSuggestions.length > 0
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

  useEffect(() => {
    const controller = new AbortController()
    setSuggestions([])
    setSearchMessage(null)

    const getData = async (query: string) => {
      setIsSearching(true)
      try {
        const coordinates = parseCoordinates(query)
        const data = coordinates
          ? await getReversePlaces(
              coordinates.latitude,
              coordinates.longitude,
              controller.signal,
            )
          : await getPlaces(query, controller.signal)
        if (controller.signal.aborted) return

        const normalizedFeatures = data.features
          .map((feature) =>
            coordinates
              ? {
                  ...feature,
                  properties: { ...feature.properties, coordinates },
                }
              : feature,
          )
          .filter((feature) => getFeatureCoordinates(feature) !== null)

        setSuggestions(normalizedFeatures)
        if (!normalizedFeatures.length) {
          setSearchMessage('Nenhum endereço encontrado.')
        }
      } catch (error) {
        if (isCanceledRequest(error, controller.signal)) {
          return
        }
        console.error(error)
        setSuggestions([])
        setSearchMessage('Não foi possível buscar endereços. Tente novamente.')
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false)
        }
      }
    }

    if (
      shouldGeocodeRef.current &&
      debouncedAddress &&
      address === debouncedAddress &&
      debouncedAddress.trim().length > 0 &&
      !hasEquipmentSuggestions
    ) {
      getData(debouncedAddress)
    } else {
      setSuggestions([])
      setIsSearching(false)
    }

    return () => {
      controller.abort()
    }
  }, [address, debouncedAddress, hasEquipmentSuggestions])

  function selectEquipment(equipment: EquipmentSuggestion) {
    shouldGeocodeRef.current = false
    setValue('address', equipment.code)
    setViewport({
      zoom: 18,
      longitude: equipment.position[0],
      latitude: equipment.position[1],
    })
    setAddressMarker(null)
    setIsVisible(false)
    setSuggestions([])
    setSearchMessage(null)
    setIsSearching(false)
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
    shouldGeocodeRef.current = false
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
    setSuggestions([])
    setSearchMessage(null)
    setIsSearching(false)
    setActiveIndex(-1)
  }

  function handleClear() {
    shouldGeocodeRef.current = false
    reset({ address: '' })
    setAddressMarker(null)
    setIsVisible(false)
    setSuggestions([])
    setSearchMessage(null)
    setIsSearching(false)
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
        shouldGeocodeRef.current = true
        setOpenSuggestions(true)
        setActiveIndex(-1)
      },
    },
  )

  const showClearButton = Boolean(address?.trim()) || isVisible

  return (
    <Card
      className={cn(
        'w-[21.125rem]',
        !hasSuggestions || !openSuggestions ? '' : 'rounded-b-none',
      )}
    >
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
        <div className="relative flex w-[21rem] items-center">
          <Search className="absolute left-2 h-4 w-4" aria-hidden="true" />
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
            <p
              role="status"
              className="px-2 py-2 text-sm text-muted-foreground"
            >
              Buscando endereços...
            </p>
          )}
          {!hasEquipmentSuggestions && !isSearching && searchMessage && (
            <p
              role="status"
              className="px-2 py-2 text-sm text-muted-foreground"
            >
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
                  className="px-2 py-1 text-xs font-semibold text-muted-foreground"
                >
                  Equipamentos ({equipmentSuggestions.length})
                </p>
                {equipmentSuggestions.map((equipment, index) => (
                  <button
                    key={`${equipment.type}-${equipment.origin}-${equipment.code}-${index}`}
                    id={`${listboxId}-option-${index}`}
                    type="button"
                    role="option"
                    aria-selected={activeIndex === index}
                    className={cn(
                      'flex w-full flex-col rounded-lg p-2 text-left hover:bg-accent focus:bg-accent',
                      activeIndex === index && 'bg-accent',
                    )}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => selectEquipment(equipment)}
                  >
                    <span className="font-medium">
                      {equipment.code} · {equipment.type} · {equipment.origin}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {equipment.location || 'Endereço não informado'}
                    </span>
                  </button>
                ))}
              </div>
            )}
            {!hasEquipmentSuggestions &&
              validPlaces.map((place, index) => (
                <button
                  key={`${place.address}-${place.latitude}-${place.longitude}-${index}`}
                  id={`${listboxId}-option-${index}`}
                  type="button"
                  role="option"
                  aria-selected={activeIndex === index}
                  className={cn(
                    'flex w-full flex-col rounded-lg p-2 text-left hover:bg-accent focus:bg-accent',
                    activeIndex === index && 'bg-accent',
                  )}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectPlace(place)}
                >
                  <span className="font-medium">{place.address}</span>
                  <span className="text-xs text-muted-foreground">
                    Lat: {place.latitude.toFixed(6)}, Lon:{' '}
                    {place.longitude.toFixed(6)}
                  </span>
                </button>
              ))}
          </div>
        </div>
      </form>
    </Card>
  )
})
