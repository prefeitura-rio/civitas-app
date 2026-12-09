import {
  type Layer,
  type LayersList,
  type PickingInfo,
  WebMercatorViewport,
} from '@deck.gl/core'
import { IconLayer } from '@deck.gl/layers'
import { act, renderHook } from '@testing-library/react'

import { useClusteredMapLayers } from '@/hooks/maps/use-clustered-map-layers'
import type { ClusterFeature } from '@/utils/point-clustering'
import { createPointClusterIndex } from '@/utils/point-clustering'
import {
  createRightClickRingLayer,
  getPointClusterLayerPrefix,
  POINT_CLUSTER_GROUPS,
  POINT_LAYER_IDS,
  type PointLayerId,
} from '@/utils/point-layer-config'
import {
  preparePointSource,
  type VisiblePointSource,
} from '@/utils/point-layer-sources'

jest.mock('@deck.gl/core', () =>
  jest.requireActual('../../../../node_modules/@deck.gl/core/dist/index.cjs'),
)
jest.mock('@deck.gl/layers', () =>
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

// A deliberately different schema verifies that the hook does not guess domain fields.
const records = [
  { uid: 'A', coords: [-43.2, -22.9] as [number, number], provider: 'CIVITAS' },
  { uid: 'B', coords: [-43.2, -22.9] as [number, number], provider: 'GABRIEL' },
]
const adapter = {
  getId: (point: (typeof records)[number]) => point.uid,
  getCoordinates: (point: (typeof records)[number]) => point.coords,
  getOrigin: (point: (typeof records)[number]) => point.provider,
}
const viewport = { longitude: -43.2, latitude: -22.9, zoom: 12 }
const size = { width: 1000, height: 600 }
const setViewport = jest.fn()

function source(
  layerId: PointLayerId = POINT_LAYER_IDS.radars,
): VisiblePointSource {
  return { ...preparePointSource(layerId, records, adapter), visible: true }
}

function layer(id: string): Layer {
  return new IconLayer({ id, data: [{ unrelatedToTheSource: true }] })
}

function findLayer(layers: LayersList, id: string): Layer {
  const found = layers.find(
    (candidate) =>
      candidate && !Array.isArray(candidate) && candidate.id === id,
  )
  if (!found || Array.isArray(found)) throw new Error(`Missing layer ${id}`)
  return found
}

describe('useClusteredMapLayers with explicit sources', () => {
  beforeEach(() => jest.clearAllMocks())

  it('does not construct or query indexes for hidden sources', () => {
    const sources = [{ ...source(), visible: false }]
    const { result } = renderHook(() =>
      useClusteredMapLayers(
        [layer(POINT_LAYER_IDS.radars)],
        sources,
        viewport,
        size,
        setViewport,
      ),
    )

    expect(createPointClusterIndex).not.toHaveBeenCalled()
    expect(result.current.layers).toHaveLength(1)
    expect(
      findLayer(result.current.layers, POINT_LAYER_IDS.radars).props.visible,
    ).toBe(false)
  })

  it('waits for measured dimensions and reuses the index when only the map size changes', () => {
    const camera = { ...viewport, zoom: 17 }
    const [longitude, latitude] = new WebMercatorViewport({
      ...camera,
      width: 1200,
      height: 600,
    }).unproject([1100, 300])
    const edge = {
      uid: 'EDGE',
      coords: [longitude, latitude] as [number, number],
      provider: 'CIVITAS',
    }
    const prepared = {
      ...preparePointSource(
        POINT_LAYER_IDS.radars,
        [...records, edge],
        adapter,
      ),
      visible: true,
    }
    const sources = [prepared]
    const baseLayers = [layer(prepared.layerId)]
    const { result, rerender } = renderHook(
      ({
        dimensions,
      }: {
        dimensions: { width: number; height: number } | null
      }) =>
        useClusteredMapLayers(
          baseLayers,
          sources,
          camera,
          dimensions,
          setViewport,
        ),
      {
        initialProps: { dimensions: null } as {
          dimensions: { width: number; height: number } | null
        },
      },
    )
    expect(createPointClusterIndex).not.toHaveBeenCalled()
    expect(
      findLayer(result.current.layers, prepared.layerId).props.data,
    ).toEqual([])

    rerender({ dimensions: { width: 400, height: 600 } })
    expect(
      findLayer(result.current.layers, prepared.layerId).props.data,
    ).toEqual(records)
    rerender({ dimensions: { width: 1200, height: 600 } })
    expect(
      findLayer(result.current.layers, prepared.layerId).props.data,
    ).toEqual([...records, edge])
    expect(createPointClusterIndex).toHaveBeenCalledTimes(1)
    rerender({ dimensions: null })
    expect(
      findLayer(result.current.layers, prepared.layerId).props.data,
    ).toEqual([])
  })

  it('reuses an index after hiding and showing unchanged source data', () => {
    const prepared = source()
    const baseLayers = [layer(prepared.layerId)]
    const { result, rerender } = renderHook(
      ({ visible }) =>
        useClusteredMapLayers(
          baseLayers,
          [{ ...prepared, visible }],
          viewport,
          size,
          setViewport,
        ),
      { initialProps: { visible: true } },
    )
    expect(createPointClusterIndex).toHaveBeenCalledTimes(1)
    const query = jest.spyOn(
      jest.mocked(createPointClusterIndex).mock.results[0].value,
      'getClusters',
    )
    rerender({ visible: false })
    expect(result.current.layers).toHaveLength(1)
    expect(query).not.toHaveBeenCalled()
    rerender({ visible: true })

    expect(createPointClusterIndex).toHaveBeenCalledTimes(1)
    expect(query).toHaveBeenCalledTimes(1)
    expect(
      findLayer(
        result.current.layers,
        `${getPointClusterLayerPrefix('lpr')}-circles`,
      ).props.visible,
    ).toBe(true)
  })

  it('keeps categories separate even when all their points coincide', () => {
    const sources = POINT_CLUSTER_GROUPS.map((group) =>
      source(group.layerIds[0]),
    )
    const baseLayers = sources.map((item) => layer(item.layerId))
    const { result } = renderHook(() =>
      useClusteredMapLayers(baseLayers, sources, viewport, size, setViewport),
    )

    expect(createPointClusterIndex).toHaveBeenCalledTimes(5)
    for (const group of POINT_CLUSTER_GROUPS) {
      expect(
        findLayer(
          result.current.layers,
          `${getPointClusterLayerPrefix(group.id)}-circles`,
        ).props,
      ).toEqual(expect.objectContaining({ getFillColor: group.color }))
    }
  })

  it('retains original point identity and leaves trip layers untouched at individual-point zoom', () => {
    const prepared = source()
    const trip = layer('trip-detections')
    const { result } = renderHook(() =>
      useClusteredMapLayers(
        [layer(prepared.layerId), trip],
        [prepared],
        { ...viewport, zoom: 17 },
        size,
        setViewport,
      ),
    )
    const points = findLayer(result.current.layers, prepared.layerId).props.data

    expect(points).toEqual(records)
    expect(Array.from(points as Iterable<unknown>)[0]).toBe(records[0])
    expect(findLayer(result.current.layers, trip.id)).toBe(trip)
  })

  it.each([POINT_LAYER_IDS.radars, POINT_LAYER_IDS.cameras])(
    'hides the %s ring when its equipment clusters while another icon stays visible',
    (layerId) => {
      const isolated = {
        uid: 'ISOLATED',
        coords: [-43.17, -22.9] as [number, number],
        provider: 'CIVITAS',
      }
      const allPoints = [...records, isolated]
      const prepared = {
        ...preparePointSource(layerId, allPoints, adapter),
        visible: true,
      }
      const sources = [prepared]
      const ringId = `${layerId}-right-click-highlight`
      const ring = createRightClickRingLayer(
        ringId,
        records[1],
        adapter.getCoordinates,
      )!
      const baseLayers = [ring, layer(layerId)]
      const { result, rerender } = renderHook(
        ({ zoom, clusterEnabled }) =>
          useClusteredMapLayers(
            baseLayers,
            sources,
            { ...viewport, zoom },
            size,
            setViewport,
            clusterEnabled,
          ),
        { initialProps: { zoom: 17, clusterEnabled: true } },
      )
      const ringData = () => findLayer(result.current.layers, ringId).props.data

      expect(ringData()).toEqual([records[1]])

      rerender({ zoom: 12, clusterEnabled: true })
      expect(findLayer(result.current.layers, layerId).props.data).toEqual([
        isolated,
      ])
      expect(ringData()).toEqual([])
      // The inspected equipment remains selected in the original layer.
      expect(ring.props.data).toEqual([records[1]])

      rerender({ zoom: 17, clusterEnabled: true })
      expect(ringData()).toEqual([records[1]])
      expect(createPointClusterIndex).toHaveBeenCalledTimes(1)

      rerender({ zoom: 12, clusterEnabled: false })
      expect(findLayer(result.current.layers, layerId).props.data).toEqual(
        allPoints,
      )
      expect(ringData()).toEqual([records[1]])

      rerender({ zoom: 12, clusterEnabled: true })
      expect(ringData()).toEqual([])
    },
  )

  it('guards against non-array data on right-click highlight layers', () => {
    const prepared = source()
    const ringId = `${POINT_LAYER_IDS.radars}-right-click-highlight`
    const iterableRing = new IconLayer({
      id: ringId,
      data: new Set([records[0]]) as unknown as unknown[],
    })
    const nullDataRing = {
      id: ringId,
      props: { data: null },
      clone: (next: Record<string, unknown>) => ({
        id: ringId,
        props: { data: next.data },
      }),
    } as unknown as Layer
    const undefinedDataRing = {
      id: ringId,
      props: { data: undefined },
      clone: (next: Record<string, unknown>) => ({
        id: ringId,
        props: { data: next.data },
      }),
    } as unknown as Layer

    const { result, rerender } = renderHook(
      ({ ringLayer }: { ringLayer: Layer }) =>
        useClusteredMapLayers(
          [ringLayer, layer(prepared.layerId)],
          [prepared],
          { ...viewport, zoom: 17 },
          size,
          setViewport,
        ),
      { initialProps: { ringLayer: iterableRing as Layer } },
    )

    expect(findLayer(result.current.layers, ringId).props.data).toEqual([])

    rerender({ ringLayer: nullDataRing })
    expect(findLayer(result.current.layers, ringId).props.data).toEqual([])

    rerender({ ringLayer: undefinedDataRing })
    expect(findLayer(result.current.layers, ringId).props.data).toEqual([])
  })

  it('filters highlight layers with more than four points against visible leaf data', () => {
    const isolatedA = {
      uid: 'ISO-A',
      coords: [-43.17, -22.88] as [number, number],
      provider: 'CIVITAS',
    }
    const isolatedB = {
      uid: 'ISO-B',
      coords: [-43.15, -22.86] as [number, number],
      provider: 'GABRIEL',
    }
    const extra = {
      uid: 'EXTRA',
      coords: [-43.19, -22.91] as [number, number],
      provider: 'CIVITAS',
    }
    const allPoints = [...records, isolatedA, isolatedB, extra]
    const prepared = {
      ...preparePointSource(POINT_LAYER_IDS.radars, allPoints, adapter),
      visible: true,
    }
    const ringId = `${POINT_LAYER_IDS.radars}-right-click-highlight`
    const largeHighlightLayer = new IconLayer({
      id: ringId,
      data: allPoints,
    })

    const { result } = renderHook(() =>
      useClusteredMapLayers(
        [largeHighlightLayer, layer(prepared.layerId)],
        [prepared],
        { ...viewport, zoom: 12 },
        size,
        setViewport,
      ),
    )

    expect(findLayer(result.current.layers, ringId).props.data).toEqual([
      isolatedA,
      isolatedB,
      extra,
    ])
  })

  it('prepares no additional indexes when only layer presentation changes', () => {
    const prepared = source()
    const { rerender } = renderHook(
      ({ selected }) =>
        useClusteredMapLayers(
          [
            new IconLayer({
              id: prepared.layerId,
              data: [],
              getSize: selected ? 30 : 24,
            }),
          ],
          [prepared],
          viewport,
          size,
          setViewport,
        ),
      { initialProps: { selected: false } },
    )
    expect(createPointClusterIndex).toHaveBeenCalledTimes(1)
    rerender({ selected: true })
    expect(createPointClusterIndex).toHaveBeenCalledTimes(1)
  })

  it('rebuilds only the group whose prepared data changed', () => {
    const first = source()
    const second = source(POINT_LAYER_IDS.cameras)
    const { rerender } = renderHook(
      ({ changed }) =>
        useClusteredMapLayers(
          [layer(first.layerId), layer(second.layerId)],
          [changed, second],
          viewport,
          size,
          setViewport,
        ),
      { initialProps: { changed: first } },
    )
    expect(createPointClusterIndex).toHaveBeenCalledTimes(2)
    rerender({
      changed: {
        ...preparePointSource(first.layerId, records.slice(0, 1), adapter),
        visible: true,
      },
    })
    expect(createPointClusterIndex).toHaveBeenCalledTimes(3)
  })

  it('clears cluster hover when a source is hidden, without rebuilding the index', () => {
    const prepared = source()
    const baseLayers = [layer(prepared.layerId)]
    const { result, rerender } = renderHook(
      ({ sources }) =>
        useClusteredMapLayers(baseLayers, sources, viewport, size, setViewport),
      { initialProps: { sources: [prepared] } },
    )
    const circles = findLayer(
      result.current.layers,
      `${getPointClusterLayerPrefix('lpr')}-circles`,
    )
    const [cluster] = Array.from(circles.props.data as Iterable<ClusterFeature>)
    type HoverEvent = Parameters<NonNullable<typeof circles.props.onHover>>[1]
    act(() => {
      circles.props.onHover?.(
        { object: cluster } as PickingInfo,
        {} as HoverEvent,
      )
    })
    expect(result.current.hoveredOriginCounts).toEqual({
      CIVITAS: 1,
      GABRIEL: 1,
    })

    rerender({ sources: [{ ...prepared, visible: false }] })

    expect(result.current.hoveredCluster).toBeNull()
    expect(createPointClusterIndex).toHaveBeenCalledTimes(1)
  })

  it('expands a clicked cluster with the native zoom and clears hover without rebuilding', () => {
    const prepared = source()
    const sources = [prepared]
    const camera = { ...viewport, pitch: 40, bearing: 65 }
    const { result } = renderHook(() =>
      useClusteredMapLayers(
        [layer(prepared.layerId)],
        sources,
        camera,
        size,
        setViewport,
      ),
    )
    const circles = findLayer(
      result.current.layers,
      `${getPointClusterLayerPrefix('lpr')}-circles`,
    )
    const [cluster] = Array.from(circles.props.data as Iterable<ClusterFeature>)
    const index = jest.mocked(createPointClusterIndex).mock.results[0].value
    const nativeZoom = index.getClusterExpansionZoom(
      cluster.properties.cluster_id,
    )
    type Event = Parameters<NonNullable<typeof circles.props.onClick>>[1]
    act(() =>
      circles.props.onHover?.({ object: cluster } as PickingInfo, {} as Event),
    )
    expect(result.current.hoveredCluster).toBe(cluster)

    act(() =>
      circles.props.onClick?.({ object: cluster } as PickingInfo, {} as Event),
    )

    expect(setViewport).toHaveBeenCalledWith({
      ...camera,
      longitude: cluster.geometry.coordinates[0],
      latitude: cluster.geometry.coordinates[1],
      zoom: nativeZoom,
      transitionDuration: 350,
    })
    expect(result.current.hoveredCluster).toBeNull()
    expect(createPointClusterIndex).toHaveBeenCalledTimes(1)
  })

  it('keeps a continuous representation across the final fractional cluster zoom', () => {
    const prepared = source()
    const sources = [prepared]
    const baseLayers = [layer(prepared.layerId)]
    const { result, rerender } = renderHook(
      ({ zoom }) =>
        useClusteredMapLayers(
          baseLayers,
          sources,
          { ...viewport, zoom },
          size,
          setViewport,
        ),
      { initialProps: { zoom: 16 } },
    )
    const clusterId = `${getPointClusterLayerPrefix('lpr')}-circles`
    expect(
      Array.from(
        findLayer(result.current.layers, clusterId).props
          .data as Iterable<ClusterFeature>,
      )[0].properties.point_count,
    ).toBe(2)
    expect(
      findLayer(result.current.layers, prepared.layerId).props.data,
    ).toEqual([])

    rerender({ zoom: 16.99 })
    expect(
      Array.from(
        findLayer(result.current.layers, clusterId).props
          .data as Iterable<ClusterFeature>,
      )[0].properties.point_count,
    ).toBe(2)
    expect(
      findLayer(result.current.layers, prepared.layerId).props.data,
    ).toEqual([])

    rerender({ zoom: 17 })
    expect(
      result.current.layers.some(
        (item) => item && !Array.isArray(item) && item.id === clusterId,
      ),
    ).toBe(false)
    expect(
      findLayer(result.current.layers, prepared.layerId).props.data,
    ).toEqual(records)
    expect(createPointClusterIndex).toHaveBeenCalledTimes(1)
  })

  it('renders all individual points without clusters when clusterEnabled is false and reuses the index when re-enabled', () => {
    const prepared = source()
    const sources = [prepared]
    const baseLayers = [layer(prepared.layerId)]
    const clusterId = `${getPointClusterLayerPrefix('lpr')}-circles`

    const { result, rerender } = renderHook(
      ({ clusterEnabled }) =>
        useClusteredMapLayers(
          baseLayers,
          sources,
          viewport,
          size,
          setViewport,
          clusterEnabled,
        ),
      { initialProps: { clusterEnabled: true } },
    )

    expect(createPointClusterIndex).toHaveBeenCalledTimes(1)
    expect(findLayer(result.current.layers, clusterId)).toBeDefined()
    expect(
      findLayer(result.current.layers, prepared.layerId).props.data,
    ).toEqual([])

    rerender({ clusterEnabled: false })

    expect(
      result.current.layers.some(
        (item) => item && !Array.isArray(item) && item.id === clusterId,
      ),
    ).toBe(false)
    expect(
      findLayer(result.current.layers, prepared.layerId).props.data,
    ).toEqual(records)
    expect(result.current.hoveredCluster).toBeNull()
    expect(createPointClusterIndex).toHaveBeenCalledTimes(1)

    rerender({ clusterEnabled: true })

    expect(findLayer(result.current.layers, clusterId)).toBeDefined()
    expect(createPointClusterIndex).toHaveBeenCalledTimes(1)
  })
})
