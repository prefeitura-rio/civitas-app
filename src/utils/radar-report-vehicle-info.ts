import {
  getRadarReportVehicle,
  type RadarReportVehicle,
} from '@/http/cars/plate/get-radar-report-vehicle'
import { queryClient } from '@/lib/react-query'

function formatVehicleInfo(vehicle: RadarReportVehicle | null): string {
  if (!vehicle) return 'Não informado'

  const modelAndYear = [vehicle.model, vehicle.year]
    .map((value) => value?.trim() || '')
    .filter(Boolean)
    .join(' ')
  const colorLine = vehicle.color?.trim() || ''

  return (
    [modelAndYear, colorLine].filter(Boolean).join('\n').toUpperCase() ||
    'Não informado'
  )
}

export async function getRadarReportVehicleInfo(
  plate: string,
): Promise<string> {
  try {
    const vehicle = await queryClient.fetchQuery({
      queryKey: ['cars', 'radar-report-vehicle', plate],
      queryFn: () => getRadarReportVehicle(plate),
      staleTime: 30 * 24 * 60 * 60 * 1000,
      retry: false,
    })
    return formatVehicleInfo(vehicle)
  } catch {
    return 'Não informado'
  }
}
