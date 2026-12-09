'use client'

import 'mapbox-gl/dist/mapbox-gl.css'

import { type Deck, DeckGL } from 'deck.gl'
import { useCallback, useRef } from 'react'
import MapGl, { type MapRef } from 'react-map-gl'

import { useClusteredMapLayers } from '@/hooks/maps/use-clustered-map-layers'
import { useMapLayers } from '@/hooks/maps/use-map-layers'
import { useMapState } from '@/hooks/maps/use-map-state'
import { useMouseInteractions } from '@/hooks/maps/use-mouse-interactions'
import { useSelectionManagement } from '@/hooks/maps/use-selection-management'
import { type MapSize, useMapSize } from '@/hooks/use-map-size'
import { useMap } from '@/hooks/useContexts/use-map-context'

import { MAPBOX_ACCESS_TOKEN } from './components/constants'
import { ContextMenu } from './components/context-menu'
import { HoverCards } from './components/hover-cards'
import { MapLayerControl } from './components/layer-toggle'
import { MapFloatingControls } from './components/map-floating-controls'
import { SearchBox } from './components/search-box'
import { SelectionCards } from './components/select-cards'

export function Map() {
  const deckRef = useRef<Deck | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<MapRef | null>(null)

  const {
    clusterMode,
    contextMenuPickingInfo,
    openContextMenu,
    setContextMenuPickingInfo,
    setOpenContextMenu,
    zoomToLocation,
  } = useMap()

  const mapState = useMapState({ mapRef, deckRef })
  const viewportRef = useRef(mapState.viewport)
  viewportRef.current = mapState.viewport

  const getProximity = useCallback((): [number, number] | undefined => {
    const { longitude, latitude } = viewportRef.current ?? {}
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
      return undefined
    }
    return [longitude, latitude]
  }, [])
  const mapLayers = useMapLayers()
  const { mapSize, handleResize } = useMapSize()
  const handleMapResize = useCallback(
    (dimensions: MapSize) => {
      handleResize(dimensions)
      mapRef.current?.resize()
    },
    [handleResize],
  )
  const clusteredMap = useClusteredMapLayers(
    mapLayers.mapLayers,
    mapLayers.pointSources,
    mapState.viewport,
    mapSize,
    mapState.setViewport,
    clusterMode === 'auto',
  )
  const mouseInteractions = useMouseInteractions({
    deckRef,
    multiSelectRadar: mapLayers.multiSelectRadar,
    selectCamera: mapLayers.selectCamera,
    setSelectedRadar: mapLayers.setSelectedRadar,
    setSelectedCamera: mapLayers.setSelectedCamera,
    setContextMenuPickingInfo,
    setOpenContextMenu,
    zoomToLocation,
  })

  useSelectionManagement({
    selectedRadar: mapLayers.selectedRadar,
    selectedCamera: mapLayers.selectedCamera,
    setSelectedCamera: mapLayers.setSelectedCamera,
  })

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden"
      onContextMenu={mouseInteractions.handleRightClick}
      onMouseDown={mouseInteractions.handleMouseDown}
      onMouseMove={mouseInteractions.handleMouseMove}
      onMouseUp={mouseInteractions.handleMouseUp}
      onClick={mouseInteractions.handleLeftClick}
    >
      <DeckGL
        ref={deckRef}
        initialViewState={mapState.viewport}
        controller={{ dragRotate: false, touchRotate: false }}
        onResize={handleMapResize}
        layers={[
          ...clusteredMap.layers,
          ...(mapLayers.topPriorityLayers ?? []),
        ]}
        onViewStateChange={mapState.handleViewStateChange}
        getCursor={mapState.getCursor}
      >
        <MapGl
          ref={mapRef}
          mapStyle={mapState.mapStyleValue}
          mapboxAccessToken={MAPBOX_ACCESS_TOKEN}
          dragRotate={false}
          pitchWithRotate={false}
          touchPitch={false}
          maxPitch={0}
        />
      </DeckGL>
      <div className="absolute-x-centered top-2 z-50 w-[min(21.125rem,calc(100vw-2rem))]">
        <SearchBox
          isVisible={mapLayers.isAddressVisible}
          setIsVisible={mapLayers.setIsAddressVisible}
          setAddressMarker={mapLayers.setAddressMarker}
          setViewport={mapState.setViewport}
          getProximity={getProximity}
          radars={mapLayers.radars}
          cameras={mapLayers.cameras}
          visibleRadars={mapLayers.searchRadars}
          visibleCameras={mapLayers.searchCameras}
          setSelectedRadar={mapLayers.setSelectedRadar}
          setSelectedCamera={mapLayers.setSelectedCamera}
          selectCamera={mapLayers.selectCamera}
        />
      </div>
      <SelectionCards mapWidth={mapSize?.width} />
      <HoverCards />
      <MapLayerControl />
      <MapFloatingControls />
      {clusteredMap.hoveredCluster ? (
        <div className="absolute right-3 top-14 z-40 min-w-48 rounded-md border bg-background px-3 py-2 text-xs shadow-md">
          <p className="font-semibold text-foreground">
            {`${clusteredMap.hoveredCluster.properties.point_count} pontos`}
          </p>
          {Object.entries(clusteredMap.hoveredOriginCounts).map(
            ([origin, count]) => (
              <p key={origin} className="text-muted-foreground">
                {origin}: {count}
              </p>
            ),
          )}
        </div>
      ) : null}
      <ContextMenu
        mapContainerRef={containerRef}
        open={openContextMenu}
        onOpenChange={setOpenContextMenu}
        pickingInfo={contextMenuPickingInfo}
      />
    </div>
  )
}
