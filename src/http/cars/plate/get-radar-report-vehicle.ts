import { api } from '@/lib/api'

export type RadarReportVehicle = {
  model: string | null
  year: string | null
  color: string | null
}

export async function getRadarReportVehicle(
  plate: string,
): Promise<RadarReportVehicle | null> {
  const { data } = await api.get<RadarReportVehicle | null>(
    `/cars/radar-report-vehicle/${encodeURIComponent(plate)}`,
  )
  return data
}
