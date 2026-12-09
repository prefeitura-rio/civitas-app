'use client'

import '@/utils/string-extensions'

import { MapPin, RotateCcw, X } from 'lucide-react'
import { useCallback } from 'react'

import { badgeVariants } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import type { Camera } from '@/models/entities'
import { useMapStore } from '@/stores/use-map-store'
import { getCameraOrigin } from '@/utils/collection-point-origin'

interface CameraSelectCardProps {
  selectedObject: Camera | null
  setSelectedObject: (value: Camera | null) => void
  className?: string
}

function getSafeStreamingUrl(url?: string | null): string | null {
  const trimmed = url?.trim()
  if (!trimmed) return null

  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
      ? trimmed
      : null
  } catch {
    return null
  }
}

export function CameraSelectCard({
  selectedObject,
  setSelectedObject,
  className,
}: CameraSelectCardProps) {
  const zoomToLocation = useMapStore((state) => state.zoomToLocation)
  const restorePreviousViewport = useMapStore(
    (state) => state.restorePreviousViewport,
  )
  const previousViewport = useMapStore((state) => state.previousViewport)

  const handleZoomToCamera = useCallback(() => {
    if (selectedObject) {
      zoomToLocation(
        selectedObject.latitude,
        selectedObject.longitude,
        18,
        true,
      )
    }
  }, [selectedObject, zoomToLocation])

  const handleRestorePreviousViewport = useCallback(() => {
    restorePreviousViewport()
  }, [restorePreviousViewport])

  const handleCloseCard = useCallback(() => {
    setSelectedObject(null)
  }, [setSelectedObject])

  const safeStreamingUrl = getSafeStreamingUrl(selectedObject?.streamingUrl)

  const handleOpenStreaming = useCallback(() => {
    if (safeStreamingUrl) {
      window.open(safeStreamingUrl, '_blank', 'noopener,noreferrer')
    }
  }, [safeStreamingUrl])
  return (
    <Card
      className={cn(
        'absolute left-2 top-2 w-72 w-[400px] tracking-tighter',
        !selectedObject ? 'hidden' : '',
        className,
      )}
    >
      <div className="relative">
        <Button
          variant="outline"
          className="absolute right-1 top-1 h-5 w-5 p-0"
          onClick={handleCloseCard}
        >
          <X className="h-4 w-4" />
        </Button>
        <CardHeader className="border-b px-4 py-3 pr-9">
          <CardTitle className="flex flex-wrap items-center gap-x-2 gap-y-1 text-left text-sm font-semibold tracking-tighter">
            <span>Câmera</span>
            {selectedObject && (
              <span
                className={badgeVariants({
                  variant: 'default',
                  className: 'shrink-0 leading-none',
                })}
                title="Sistema de origem"
              >
                {getCameraOrigin(selectedObject.sistemaOrigem)}
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 py-3">
          <div className="space-y-3 text-sm">
            <div className="flex flex-col space-y-1">
              <span className="text-sm font-medium">Código</span>
              <span className="text-sm text-muted-foreground">
                {selectedObject?.code}
              </span>
            </div>

            <div className="flex flex-col space-y-1">
              <div className="flex items-center gap-1">
                <MapPin className="size-4 shrink-0" />
                <span className="text-sm font-medium">Localização</span>
              </div>
              <span className="text-sm text-muted-foreground">
                {selectedObject?.location.capitalizeFirstLetter()}
              </span>
            </div>

            {selectedObject?.zone && (
              <div className="flex flex-col space-y-1">
                <span className="text-sm font-medium">Zona</span>
                <span className="text-sm text-muted-foreground">
                  {selectedObject?.zone.capitalizeFirstLetter()}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col space-y-1">
                <span className="text-sm font-medium">Latitude</span>
                <span className="text-sm text-muted-foreground">
                  {selectedObject?.latitude?.toFixed(6)}
                </span>
              </div>
              <div className="flex flex-col space-y-1">
                <span className="text-sm font-medium">Longitude</span>
                <span className="text-sm text-muted-foreground">
                  {selectedObject?.longitude?.toFixed(6)}
                </span>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={handleZoomToCamera}
              >
                <MapPin className="mr-2 h-4 w-4" />
                Focar na Câmera
              </Button>
              {previousViewport && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRestorePreviousViewport}
                  title="Voltar ao zoom anterior"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              )}
            </div>

            <div className="pt-2">
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={handleOpenStreaming}
                disabled={!safeStreamingUrl}
              >
                Abrir Streaming
              </Button>
            </div>
          </div>
        </CardContent>
      </div>
    </Card>
  )
}
