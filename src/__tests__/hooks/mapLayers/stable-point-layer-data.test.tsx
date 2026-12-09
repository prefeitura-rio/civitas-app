import { type LayersList, type PickingInfo } from '@deck.gl/core'
import { act, renderHook } from '@testing-library/react'
import { useMemo } from 'react'

import { useCamera } from '@/hooks/mapLayers/use-cameras'
import { useRadarLayer } from '@/hooks/mapLayers/use-radar-layer'
import { useClusteredMapLayers } from '@/hooks/maps/use-clustered-map-layers'
import type { Camera, CollectionPoint } from '@/models/entities'
import { createPointClusterIndex } from '@/utils/point-clustering'
import {
  createCameraSources,
  createCollectionPointSources,
} from '@/utils/point-layer-sources'

jest.mock('@deck.gl/core', () =>
  jest.requireActual('../../../../node_modules/@deck.gl/core/dist/index.cjs'),
)
jest.mock('@deck.gl/layers', () =>
  jest.requireActual('../../../../node_modules/@deck.gl/layers/dist/index.cjs'),
)
jest.mock('deck.gl', () =>
  jest.requireActual('../../../../node_modules/@deck.gl/layers/dist/index.cjs'),
)
jest.mock('supercluster', () =>
  jest.requireActual(
    '../../../../node_modules/supercluster/dist/supercluster.js',
  ),
)
jest.mock('@/utils/point-clustering', () => {
  const actual = jest.requireActual('@/utils/point-clustering')
  return {
    ...actual,
    createPointClusterIndex: jest.fn(actual.createPointClusterIndex),
  }
})
jest.mock('@/hooks/useQueries/useCollectionPoints', () => ({
  useCollectionPoints: () => ({ data: mockRadars }),
}))
jest.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: mockCameras, isLoading: false }),
}))
jest.mock('@/http/cameras-cor/get-cameras-cor', () => ({
  getCamera: jest.fn(),
}))
jest.mock('@/stores/use-map-store', () => ({
  useMapStore: (selector: (state: unknown) => unknown) =>
    selector({
      setMultipleSelectedRadars: jest.fn(),
      radarInfoMode: mockRadarInfoMode,
    }),
}))

const radar: CollectionPoint = {
  cetRioCode: 'LPR-1',
  company: 'GABRIEL',
  longitude: -43.2,
  latitude: -22.9,
  location: 'Centro',
  district: 'Centro',
  direction: null,
  lane: null,
  lastDetectionTime: null,
  activeInLast24Hours: true,
}
const camera: Camera = {
  code: 'CAM-1',
  sistemaOrigem: 'TIXI',
  longitude: -43.2,
  latitude: -22.9,
  location: 'Centro',
  zone: 'Centro',
  streamingUrl: '',
}
let mockRadars: CollectionPoint[]
let mockCameras: Camera[]
let mockRadarInfoMode: CollectionPoint | null
const viewport = { longitude: -43.2, latitude: -22.9, zoom: 12 }
const size = { width: 1000, height: 600 }
const setViewport = jest.fn()

function getRenderedLayer(layers: LayersList, id: string) {
  const found = layers.find(
    (candidate) =>
      candidate && !Array.isArray(candidate) && candidate.id === id,
  )
  if (!found || Array.isArray(found)) throw new Error(`Missing layer ${id}`)
  return found
}

function usePointLayers(selected: string[], zoom = viewport.zoom) {
  const radars = useRadarLayer(selected)
  const cameras = useCamera()
  const currentViewport = useMemo(() => ({ ...viewport, zoom }), [zoom])
  const radarSources = useMemo(
    () => createCollectionPointSources(radars.visibleData),
    [radars.visibleData],
  )
  const cameraSources = useMemo(
    () => createCameraSources(cameras.visibleData),
    [cameras.visibleData],
  )
  const sources = useMemo(
    () => [
      ...radarSources.map((source) => ({
        ...source,
        visible: radars.isVisible,
      })),
      ...cameraSources.map((source) => ({
        ...source,
        visible: cameras.isVisible,
      })),
    ],
    [radarSources, cameraSources, radars.isVisible, cameras.isVisible],
  )
  const clustered = useClusteredMapLayers(
    [
      radars.highlightLayer,
      radars.layer,
      cameras.highlightLayer,
      cameras.layer,
    ],
    sources,
    currentViewport,
    size,
    setViewport,
  )
  return { radars, cameras, clustered }
}

describe('point source stability through visual interactions', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockRadars = [radar, { ...radar, cetRioCode: 'LPR-2', company: 'CIVITAS' }]
    mockCameras = [camera, { ...camera, code: 'CAM-2', sistemaOrigem: 'DC3' }]
    mockRadarInfoMode = null
  })

  it('keeps inspection open while rings follow the selected equipment through zoom and origin filters', () => {
    mockRadars = [
      ...mockRadars,
      { ...radar, cetRioCode: 'LPR-3', longitude: -43.17 },
    ]
    mockCameras = [
      ...mockCameras,
      { ...camera, code: 'CAM-3', longitude: -43.17 },
    ]
    // Cards can hold copies; the ring must resolve the current source object.
    mockRadarInfoMode = { ...mockRadars[1] }
    const selectedCamera = { ...mockCameras[1] }
    const { result, rerender } = renderHook(
      ({ zoom }) => usePointLayers([], zoom),
      { initialProps: { zoom: 17 } },
    )
    act(() => result.current.cameras.handleSelectObject(selectedCamera))

    const renderedData = (id: string) =>
      getRenderedLayer(result.current.clustered.layers, id).props.data
    const assertInspectionOpen = () => {
      expect(mockRadarInfoMode?.cetRioCode).toBe('LPR-2')
      expect(result.current.cameras.selectedObject).toBe(selectedCamera)
    }
    const radarRingId = 'radars-right-click-highlight'
    const cameraRingId = 'cameras-right-click-highlight'
    expect(renderedData(radarRingId)).toEqual([mockRadars[1]])
    expect(renderedData(cameraRingId)).toEqual([mockCameras[1]])
    const ringPosition = result.current.cameras.highlightLayer!.props
      .getPosition as unknown as (point: Camera) => number[]
    const iconPosition = result.current.cameras.layer.props
      .getPosition as unknown as (point: Camera) => number[]
    expect(ringPosition(mockCameras[1])).toEqual(iconPosition(mockCameras[1]))

    rerender({ zoom: 12 })
    expect(renderedData('radars')).toEqual([mockRadars[2]])
    expect(renderedData('cameras')).toEqual([mockCameras[2]])
    expect(renderedData(radarRingId)).toEqual([])
    expect(renderedData(cameraRingId)).toEqual([])
    assertInspectionOpen()

    rerender({ zoom: 17 })
    expect(renderedData(radarRingId)).toEqual([mockRadars[1]])
    expect(renderedData(cameraRingId)).toEqual([mockCameras[1]])
    assertInspectionOpen()

    act(() => {
      result.current.radars.toggleOrigin('CIVITAS')
      result.current.cameras.toggleOrigin('DC3')
    })
    expect(renderedData('radars')).toEqual([mockRadars[0]])
    expect(renderedData('cameras')).toEqual([mockCameras[0]])
    expect(renderedData(radarRingId)).toEqual([])
    expect(renderedData(cameraRingId)).toEqual([])
    assertInspectionOpen()

    act(() => {
      result.current.radars.toggleOrigin('CIVITAS')
      result.current.cameras.toggleOrigin('DC3')
    })
    expect(renderedData(radarRingId)).toEqual([mockRadars[1]])
    expect(renderedData(cameraRingId)).toEqual([mockCameras[1]])
    assertInspectionOpen()
  })

  it('targets the second equipment ring and clustering when two equipments share the same code', () => {
    const duplicateRadarFirst: CollectionPoint = {
      ...radar,
      cetRioCode: 'DUP-01',
      company: 'GABRIEL',
      longitude: -43.2,
      latitude: -22.9,
    }
    const duplicateRadarSecond: CollectionPoint = {
      ...radar,
      cetRioCode: 'DUP-01',
      company: 'CIVITAS',
      longitude: -43.17,
      latitude: -22.88,
    }
    const clusterNeighborRadar: CollectionPoint = {
      ...radar,
      cetRioCode: 'LPR-NEIGHBOR',
      company: 'CETRIO',
      longitude: -43.2,
      latitude: -22.9,
    }
    const duplicateCameraFirst: Camera = {
      ...camera,
      code: 'CAM-DUP',
      sistemaOrigem: 'TIXI',
      longitude: -43.2,
      latitude: -22.9,
    }
    const duplicateCameraSecond: Camera = {
      ...camera,
      code: 'CAM-DUP',
      sistemaOrigem: 'DC3',
      longitude: -43.17,
      latitude: -22.88,
    }
    const clusterNeighborCamera: Camera = {
      ...camera,
      code: 'CAM-NEIGHBOR',
      sistemaOrigem: 'COR',
      longitude: -43.2,
      latitude: -22.9,
    }

    mockRadars = [
      duplicateRadarFirst,
      duplicateRadarSecond,
      clusterNeighborRadar,
    ]
    mockCameras = [
      duplicateCameraFirst,
      duplicateCameraSecond,
      clusterNeighborCamera,
    ]
    mockRadarInfoMode = { ...duplicateRadarSecond }
    const selectedCameraCopy = { ...duplicateCameraSecond }

    const { result, rerender } = renderHook(
      ({ zoom }) => usePointLayers([], zoom),
      { initialProps: { zoom: 17 } },
    )
    act(() => result.current.cameras.handleSelectObject(selectedCameraCopy))

    const renderedData = (id: string) =>
      getRenderedLayer(result.current.clustered.layers, id).props
        .data as unknown[]
    const radarRingId = 'radars-right-click-highlight'
    const cameraRingId = 'cameras-right-click-highlight'

    expect(renderedData(radarRingId)).toHaveLength(1)
    expect(renderedData(radarRingId)[0]).toBe(duplicateRadarSecond)
    expect(renderedData(cameraRingId)).toHaveLength(1)
    expect(renderedData(cameraRingId)[0]).toBe(duplicateCameraSecond)

    const radarRingPosition = result.current.radars.highlightLayer!.props
      .getPosition as unknown as (point: CollectionPoint) => number[]
    const cameraRingPosition = result.current.cameras.highlightLayer!.props
      .getPosition as unknown as (point: Camera) => number[]
    expect(radarRingPosition(duplicateRadarSecond)).toEqual([-43.17, -22.88])
    expect(cameraRingPosition(duplicateCameraSecond)).toEqual([-43.17, -22.88])

    // At zoom 12 the first duplicate clusters with the neighbor at (-43.2, -22.9),
    // while the second duplicate at (-43.17, -22.88) stays unclustered and keeps its ring.
    rerender({ zoom: 12 })
    expect(renderedData(radarRingId)).toEqual([duplicateRadarSecond])
    expect(renderedData(cameraRingId)).toEqual([duplicateCameraSecond])

    // Hiding the 1st duplicate's origin keeps the 2nd duplicate's ring visible.
    act(() => {
      result.current.radars.toggleOrigin('GABRIEL')
      result.current.cameras.toggleOrigin('TIXI')
    })
    expect(renderedData(radarRingId)).toEqual([duplicateRadarSecond])
    expect(renderedData(cameraRingId)).toEqual([duplicateCameraSecond])

    // Hiding the 2nd duplicate's origin hides its ring even though the 1st shares the code.
    act(() => {
      result.current.radars.toggleOrigin('CIVITAS')
      result.current.cameras.toggleOrigin('DC3')
    })
    expect(renderedData(radarRingId)).toEqual([])
    expect(renderedData(cameraRingId)).toEqual([])
  })

  it('resolves the second coincident equipment offset when two equipments share code and coordinates', () => {
    const firstRadar: CollectionPoint = {
      ...radar,
      cetRioCode: 'SAME-COORDS',
      company: 'GABRIEL',
      longitude: -43.2,
      latitude: -22.9,
    }
    const secondRadar: CollectionPoint = {
      ...radar,
      cetRioCode: 'SAME-COORDS',
      company: 'CIVITAS',
      longitude: -43.2,
      latitude: -22.9,
    }
    const firstCamera: Camera = {
      ...camera,
      code: 'SAME-CAM',
      sistemaOrigem: 'TIXI',
      longitude: -43.2,
      latitude: -22.9,
    }
    const secondCamera: Camera = {
      ...camera,
      code: 'SAME-CAM',
      sistemaOrigem: 'DC3',
      longitude: -43.2,
      latitude: -22.9,
    }

    mockRadars = [firstRadar, secondRadar]
    mockCameras = [firstCamera, secondCamera]
    mockRadarInfoMode = { ...secondRadar }
    const selectedCameraCopy = { ...secondCamera }

    const { result } = renderHook(() => usePointLayers([], 17))
    act(() => result.current.cameras.handleSelectObject(selectedCameraCopy))

    const radarRingLayer = getRenderedLayer(
      result.current.clustered.layers,
      'radars-right-click-highlight',
    )
    const cameraRingLayer = getRenderedLayer(
      result.current.clustered.layers,
      'cameras-right-click-highlight',
    )
    const radarTarget = (radarRingLayer.props.data as CollectionPoint[])[0]
    const cameraTarget = (cameraRingLayer.props.data as Camera[])[0]
    expect(radarTarget).toBe(secondRadar)
    expect(cameraTarget).toBe(secondCamera)

    const getRadarPos = (
      radarRingLayer.props as unknown as {
        getPosition: (point: CollectionPoint) => number[]
      }
    ).getPosition
    const getCameraPos = (
      cameraRingLayer.props as unknown as {
        getPosition: (point: Camera) => number[]
      }
    ).getPosition
    expect(getRadarPos(radarTarget)[0]).toBeCloseTo(-43.19999, 8)
    expect(getRadarPos(radarTarget)[1]).toBeCloseTo(-22.90001, 8)
    expect(getCameraPos(cameraTarget)[0]).toBeCloseTo(-43.19999, 8)
    expect(getCameraPos(cameraTarget)[1]).toBeCloseTo(-22.90001, 8)
  })

  it('separates overlapping camera icons without changing their coordinates or selection', () => {
    const { result } = renderHook(() => useCamera())
    const position = result.current.layer.props.getPosition as unknown as (
      point: Camera,
    ) => number[]
    expect(position(mockCameras[0])).toEqual([-43.2, -22.9])
    expect(position(mockCameras[1])[0]).toBeCloseTo(-43.19999, 8)
    expect(position(mockCameras[1])[1]).toBeCloseTo(-22.90001, 8)
    expect(mockCameras[1].longitude).toBe(-43.2)
    expect(mockCameras[1].latitude).toBe(-22.9)
    act(() => result.current.handleSelectObject(mockCameras[1]))
    expect(result.current.selectedObject).toBe(mockCameras[1])
    act(() => result.current.toggleOrigin('TIXI'))
    expect(result.current.visibleData).toEqual([mockCameras[1]])
    const filteredPosition = result.current.layer.props
      .getPosition as unknown as (point: Camera) => number[]
    expect(filteredPosition(mockCameras[1])[0]).toBeCloseTo(-43.19999, 8)
  })

  it('keeps LPR data and spatial indexes through hover, selection and visibility changes', () => {
    const { result } = renderHook(() => usePointLayers([]))
    const regularData = result.current.radars.layer.props.data
    const renderedRadarData = () => {
      const found = result.current.clustered.layers.find(
        (candidate) =>
          candidate &&
          !Array.isArray(candidate) &&
          candidate.id === result.current.radars.layer.id,
      )
      if (!found || Array.isArray(found))
        throw new Error('Missing rendered radar layer')
      return found.props.data
    }
    const renderedData = renderedRadarData()
    jest.mocked(createPointClusterIndex).mockClear()

    const assertStableSources = (checkRenderedData = true) => {
      expect(result.current.radars.layer.props.data).toBe(regularData)
      if (checkRenderedData) expect(renderedRadarData()).toBe(renderedData)
      expect(createPointClusterIndex).not.toHaveBeenCalled()
    }

    act(() =>
      result.current.radars.setHoveredObject({
        object: radar,
      } as PickingInfo<CollectionPoint>),
    )
    assertStableSources()
    act(() => result.current.radars.setSelectedObject(radar))
    assertStableSources()
    act(() => result.current.radars.setIsVisible(false))
    assertStableSources(false)
    expect(result.current.radars.layer.props.visible).toBe(false)
    act(() => result.current.radars.setIsVisible(true))
    assertStableSources(false)
  })

  it('keeps LPR source data when multiselection changes', () => {
    const { result, rerender } = renderHook(
      ({ selected }) => usePointLayers(selected),
      { initialProps: { selected: [] as string[] } },
    )
    const regularData = result.current.radars.layer.props.data
    jest.mocked(createPointClusterIndex).mockClear()

    rerender({ selected: [radar.cetRioCode] })

    expect(result.current.radars.layer.props.data).toBe(regularData)
    expect(result.current.radars.selectedObjects).toEqual([radar])
    expect(createPointClusterIndex).not.toHaveBeenCalled()
  })

  it('keeps camera data and spatial indexes through hover, selection and visibility changes', () => {
    const { result } = renderHook(() => usePointLayers([]))
    const regularData = result.current.cameras.layer.props.data
    jest.mocked(createPointClusterIndex).mockClear()

    const assertStableSources = () => {
      expect(result.current.cameras.layer.props.data).toBe(regularData)
      expect(createPointClusterIndex).not.toHaveBeenCalled()
    }

    act(() =>
      result.current.cameras.setHoveredObject({
        object: camera,
      } as PickingInfo<Camera>),
    )
    assertStableSources()
    act(() => result.current.cameras.handleSelectObject(camera))
    assertStableSources()
    act(() => result.current.cameras.setIsVisible(false))
    assertStableSources()
    act(() => result.current.cameras.setIsVisible(true))
    assertStableSources()
  })

  it('invalidates camera icons for hover and keeps default icon fill with a red ring on right-click selection', () => {
    const { result } = renderHook(() => usePointLayers([]))
    const getCameraIcon = (point: Camera) =>
      (
        result.current.cameras.layer.props.getIcon as unknown as (
          point: Camera,
        ) => string
      )(point)

    expect(result.current.cameras.highlightLayer).toBeNull()

    act(() =>
      result.current.cameras.setHoveredObject({
        object: camera,
      } as PickingInfo<Camera>),
    )
    expect(
      result.current.cameras.layer.props.updateTriggers?.getIcon,
    ).toContain(camera.code)
    expect(getCameraIcon(camera)).toBe('highlighted')

    act(() => {
      result.current.cameras.setHoveredObject(null)
      result.current.cameras.handleSelectObject(mockCameras[1])
    })
    expect(
      result.current.cameras.layer.props.updateTriggers?.getIcon,
    ).toContain('CAM-2')
    expect(getCameraIcon(mockCameras[1])).toBe('default')
    expect(result.current.cameras.highlightLayer).not.toBeNull()
  })

  it('rebuilds the affected indexes when query data changes', () => {
    const { result, rerender } = renderHook(() => usePointLayers([]))
    const previousRadarData = result.current.radars.layer.props.data
    const previousCameraData = result.current.cameras.layer.props.data
    jest.mocked(createPointClusterIndex).mockClear()
    mockRadars = [{ ...radar, company: 'CIVITAS' }]
    mockCameras = [{ ...camera, sistemaOrigem: 'DC3' }]

    rerender()

    expect(result.current.radars.layer.props.data).not.toBe(previousRadarData)
    expect(result.current.radars.layer.props.data).toEqual(mockRadars)
    expect(result.current.cameras.layer.props.data).not.toBe(previousCameraData)
    expect(result.current.cameras.layer.props.data).toEqual(mockCameras)
    expect(createPointClusterIndex).toHaveBeenCalledTimes(2)
  })

  it('filters origins out of both the icon layer and the cluster sources', () => {
    const { result } = renderHook(() => usePointLayers([]))
    jest.mocked(createPointClusterIndex).mockClear()

    act(() => result.current.radars.toggleOrigin('CIVITAS'))

    expect(result.current.radars.layer.props.data).toEqual([radar])
    expect(createPointClusterIndex).toHaveBeenCalledTimes(1)
    expect(result.current.radars.originCounts).toEqual([
      { origin: 'CIVITAS', count: 1 },
      { origin: 'GABRIEL', count: 1 },
    ])
  })
})
