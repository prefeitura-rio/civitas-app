import { formatDate } from 'date-fns'

import type { RadarDetection } from '@/models/entities'

import type { ConsolidatedRadarDetection } from './consolidate-radar-report-detections'
import { formatCsvDateTime } from './csv'

export const RADAR_POSSIBLE_STAY_TITLE = 'Possivelmente parado até'

export type RadarPossibleStay = Pick<
  ConsolidatedRadarDetection<RadarDetection>,
  | 'timestamp'
  | 'possibleStayUntil'
  | 'parado'
  | 'total_deteccoes_parado'
  | 'minutos_parado'
>

export function getRadarPossibleStayEnd(row: RadarPossibleStay) {
  return row.parado ? (row.possibleStayUntil ?? row.timestamp) : null
}

export function getRadarPossibleStayDetectionCount(row: RadarPossibleStay) {
  return row.parado ? (row.total_deteccoes_parado ?? 0) : null
}

export function getRadarPossibleStayDuration(row: RadarPossibleStay) {
  return row.parado ? (row.minutos_parado ?? null) : null
}

export function formatRadarPossibleStayPdfCell(row: RadarPossibleStay) {
  const end = getRadarPossibleStayEnd(row)
  return end === null
    ? '—'
    : `${formatDate(end, 'dd/MM/yyyy HH:mm:ss')}\n${getRadarPossibleStayDetectionCount(row)} detecções`
}

type RadarPossibleStayCsvContext = { row: RadarPossibleStay }

export const radarPossibleStayCsvColumns = [
  {
    header: RADAR_POSSIBLE_STAY_TITLE,
    getValue: ({ row }: RadarPossibleStayCsvContext) => {
      const end = getRadarPossibleStayEnd(row)
      return end === null ? null : formatCsvDateTime(end)
    },
  },
  {
    header: 'Detecções na possível permanência',
    getValue: ({ row }: RadarPossibleStayCsvContext) =>
      getRadarPossibleStayDetectionCount(row),
  },
  {
    header: 'Duração da possível permanência (min)',
    getValue: ({ row }: RadarPossibleStayCsvContext) =>
      getRadarPossibleStayDuration(row),
  },
] as const
