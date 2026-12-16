import type { ColumnDef } from '@tanstack/react-table'
import { formatDate } from 'date-fns'

import { Label } from '@/components/ui/label'
import {
  getRadarPossibleStayDetectionCount,
  getRadarPossibleStayEnd,
  RADAR_POSSIBLE_STAY_TITLE,
  type RadarPossibleStay,
} from '@/utils/radar-possible-stay'

export function createRadarPossibleStayColumn<
  T extends RadarPossibleStay,
>(): ColumnDef<T> {
  return {
    accessorKey: 'parado',
    header: () => <Label>{RADAR_POSSIBLE_STAY_TITLE}</Label>,
    cell: ({ row }) => {
      const end = getRadarPossibleStayEnd(row.original)
      return end !== null ? (
        <span className="flex flex-col whitespace-nowrap">
          <span>{formatDate(end, 'dd/MM/yyyy HH:mm:ss')}</span>
          <span>
            {getRadarPossibleStayDetectionCount(row.original)} detecções
          </span>
        </span>
      ) : (
        <span>—</span>
      )
    },
  }
}
