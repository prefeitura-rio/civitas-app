'use client'
import { DeckGL } from '@deck.gl/react'
import { useCallback, useRef } from 'react'
import ReactMapGL from 'react-map-gl'

import { config } from '@/config'
import { useReportsMap } from '@/hooks/useContexts/use-reports-map-context'

import { SearchBox } from '../../veiculos/components/map/components/search-box'
import { MapActions } from './components/map-actions'
import { ReportHoverCard } from './components/report-hover-card'

export default function Map() {
  const {
    deckRef,
    mapRef,
    viewport,
    setViewport,
    layers: { reports, addressMarker },
  } = useReportsMap()

  const viewportRef = useRef(viewport)
  viewportRef.current = viewport

  const getProximity = useCallback((): [number, number] | undefined => {
    const { longitude, latitude } = viewportRef.current ?? {}
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
      return undefined
    }
    return [longitude, latitude]
  }, [])

  const bounds = mapRef.current?.getBounds()?.toArray()?.flat() ?? [
    -180, -85, 180, 85,
  ]
  const zoom = viewport.zoom

  return (
    <div className="h-[calc(100%-2.25rem)]">
      <DeckGL
        ref={deckRef}
        initialViewState={viewport}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
        }}
        onResize={() => mapRef?.current?.resize()}
        controller={{ dragRotate: false, touchRotate: false }}
        layers={[
          reports.layers.heatmap,
          ...reports.layers.clusteredIcons(bounds, zoom, setViewport),
          addressMarker.layer,
        ]}
        onViewStateChange={(e) => setViewport({ ...e.viewState })}
        getCursor={({ isDragging, isHovering }) => {
          if (isDragging) return 'grabbing'
          else if (isHovering) {
            return 'pointer'
          }
          return 'grab'
        }}
      >
        <ReactMapGL
          ref={mapRef}
          mapboxAccessToken={config.mapboxAccessToken}
          mapStyle={'mapbox://styles/mapbox/streets-v12'}
          dragRotate={false}
          pitchWithRotate={false}
          touchPitch={false}
          maxPitch={0}
        />
        <div className="absolute-x-centered top-2 z-50 w-[min(21.125rem,calc(100vw-2rem))]">
          <SearchBox
            isVisible={addressMarker.layerStates.isVisible}
            setIsVisible={addressMarker.layerStates.setIsVisible}
            setAddressMarker={addressMarker.layerStates.setAddressMarker}
            setViewport={setViewport}
            getProximity={getProximity}
          />
        </div>
        <MapActions />
        <ReportHoverCard />
      </DeckGL>
    </div>
  )
}
