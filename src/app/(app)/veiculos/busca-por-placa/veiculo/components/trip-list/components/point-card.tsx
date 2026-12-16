import { formatDate } from 'date-fns'
import { TriangleAlert } from 'lucide-react'

import { PossibleStayBadge } from '@/components/custom/possible-stay-badge'
import { Tooltip } from '@/components/custom/tooltip'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useMap } from '@/hooks/useContexts/use-map-context'
import type { Point } from '@/models/entities'
import { haversineDistance } from '@/utils/haversine-distance'

interface PointCardProps {
  point: Point
}

export function PointCard({ point }: PointCardProps) {
  const {
    setViewport,
    layers: {
      trips: { selectedTrip },
    },
  } = useMap()

  const points = selectedTrip?.points || []
  const isStayEndpoint =
    point.possibleStay ||
    point.possibleStayToNext ||
    points[point.index - 1]?.possibleStayToNext

  const distanceInKilometers = point.to
    ? haversineDistance({
        pointA: point.from,
        pointB: point.to,
      }) / 1000
    : 0

  const intervalInHours = point.endTime
    ? Math.abs(
        new Date(point.startTime).getTime() - new Date(point.endTime).getTime(),
      ) /
      1000 /
      60 /
      60
    : 0

  const speed = distanceInKilometers / intervalInHours

  function formatSecondsToMinutes(secondsToNextPoint: number | null) {
    if (secondsToNextPoint === null) {
      return '--'
    }

    const roundedSeconds = Math.round(secondsToNextPoint)
    if (roundedSeconds < 60) {
      return `${roundedSeconds} s`
    }

    const minutes = Math.floor(roundedSeconds / 60)
    const seconds = roundedSeconds % 60

    if (seconds === 0) {
      return `${minutes} min`
    }

    return `${minutes} min ${seconds} s`
  }

  function handlePointClick() {
    const longitude = point.from[0]
    const latitude = point.from[1]
    setViewport({
      zoom: 13.5,
      longitude,
      latitude,
    })
  }

  return (
    <div
      className="relative flex gap-2 rounded-md hover:bg-card"
      onClick={(e) => {
        e.stopPropagation()
        handlePointClick()
      }}
    >
      {point.cloneAlert && (
        <div className="absolute -left-10">
          <Tooltip
            className="p-0"
            render={
              <Card className="m-0">
                <CardHeader>
                  <CardTitle>Alerta de suspeita de placa clonada:</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="list-decoration">
                    <li>
                      <span className="text-muted-foreground">Origem: </span>
                      <span>{point.district?.capitalizeFirstLetter()}</span>
                    </li>
                    <li>
                      <span className="text-muted-foreground">Destino: </span>
                      <span>
                        {points
                          .at(point.index + 1)
                          ?.district?.capitalizeFirstLetter()}
                      </span>
                    </li>
                    <li>
                      <span className="text-muted-foreground">Distância: </span>
                      <span>{distanceInKilometers.toFixed(1)} Km</span>
                    </li>
                    <li>
                      <span className="text-muted-foreground">Intervalo: </span>
                      <span>
                        {formatSecondsToMinutes(point.secondsToNextPoint)}
                      </span>
                    </li>
                    <li>
                      <span className="text-muted-foreground">
                        Velocidade Média:{' '}
                      </span>
                      <span className="text-destructive">
                        {speed.toFixed(0)} Km/h
                      </span>
                    </li>
                  </ul>

                  <p className="">
                    Obs.: A velocidade média informada acima é calculada para
                    uma linha reta entre dois pontos na superfície da terra, não
                    considerando possíveis trajetos realizados pelo veículo. O
                    alerta é exibido quando essa velocidade média é igual ou
                    superior a 110 km/h. Detecções com distância inferior a 1 km
                    são desconsideradas para esse alerta.
                  </p>
                </CardContent>
              </Card>
            }
          >
            <TriangleAlert className="h-4 w-4 text-destructive" />
          </Tooltip>
        </div>
      )}
      <span className="w-10 shrink-0">
        {formatDate(point.startTime, 'HH:mm')}
      </span>
      {point.index > 0 && (
        <div
          className={`absolute left-[3.35rem] top-0 mt-2 h-full w-0.5 ${
            points[point.index - 1]?.possibleStayToNext
              ? 'border-l-2 border-dashed border-gray-400'
              : 'bg-primary'
          }`}
        />
      )}
      <div
        className={`z-10 mt-1.5 h-3 w-3 shrink-0 rounded-full border-2 bg-card ${point.isRepeatedStayStart ? 'invisible' : ''} ${
          isStayEndpoint ? 'border-gray-400' : 'border-primary'
        }`}
      />
      <div className="ml-1.5 flex min-w-0 flex-1 flex-col items-start text-left">
        <Tooltip text={point.location?.capitalizeFirstLetter()} asChild>
          <button type="button" className="max-w-full truncate text-left">
            {point.location?.capitalizeFirstLetter()}
          </button>
        </Tooltip>
        <span className="block truncate text-xs text-muted-foreground">
          Posição {point.index + 1}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {point.district?.capitalizeFirstLetter()}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {`${point.speed} Km/h`}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {point.direction?.trim()
            ? `Sentido ${point.direction.capitalizeFirstLetter()}`
            : 'Sentido'}
        </span>
      </div>
      {points[point.index - 1]?.possibleStayToNext && (
        <div className="ml-auto shrink-0 self-start">
          <PossibleStayBadge point={point} />
        </div>
      )}
    </div>
  )
}
