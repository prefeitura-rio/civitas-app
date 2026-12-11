import type { DetectionDTO } from '@/hooks/useQueries/useRadarsSearch'
import { api } from '@/lib/api'
import type { CollectionPoint } from '@/models/entities'

export interface GenerateRadarReportRequest {
  fileType: 'PDF' | 'CSV'
  detections: DetectionDTO[]
  radars: CollectionPoint[]
  parameters: {
    startTime: string
    endTime: string
    radarIds: string[]
    plate?: string
    timezone: string
  }
  filters: {
    applyFilters: boolean
    selectedPlate: string
    selectedLocations: string[]
    selectedRadars: string[]
  }
}

export async function generateRadarReport({
  fileType,
  detections,
  radars,
  parameters,
  filters,
}: GenerateRadarReportRequest): Promise<Blob> {
  const { data } = await api.post<Blob>(
    '/pdf/radar-search',
    {
      file_type: fileType,
      detections: detections.map((row) => ({
        plate: row.plate,
        timestamp: row.timestamp,
        equipment_code: row.equipmentCode,
        location: row.location,
        latitude: row.latitude,
        longitude: row.longitude,
        lane: row.lane,
        speed: row.speed,
      })),
      radars: radars.map((radar) => ({
        equipment_code: radar.cetRioCode,
        location: radar.location,
        latitude: radar.latitude,
        longitude: radar.longitude,
      })),
      parameters: {
        start_time: parameters.startTime,
        end_time: parameters.endTime,
        radar_ids: parameters.radarIds,
        plate: parameters.plate,
        timezone: parameters.timezone,
      },
      filters: {
        apply_filters: filters.applyFilters,
        selected_plate: filters.selectedPlate,
        selected_locations: filters.selectedLocations,
        selected_radars: filters.selectedRadars,
      },
    },
    { responseType: 'blob' },
  )
  return data
}
