import { generateRadarReport } from '@/http/cars/radar/generate-radar-report'
import { api } from '@/lib/api'
import type { CollectionPoint } from '@/models/entities'

jest.mock('@/lib/api', () => ({ api: { post: jest.fn() } }))

it('envia os dados, parâmetros, fuso e filtros ao endpoint de arquivo', async () => {
  const blob = new Blob(['report'])
  jest.mocked(api.post).mockResolvedValue({ data: blob })
  const detection = {
    plate: 'ABC1D23',
    timestamp: '2024-01-15T10:00:00Z',
    equipmentCode: 'RDR001',
    location: 'Local',
    latitude: -22.9,
    longitude: -43.2,
    lane: '',
    speed: 60,
  }
  const report = await generateRadarReport({
    fileType: 'CSV',
    detections: [detection],
    radars: [
      {
        cetRioCode: 'RDR001',
        location: 'Local',
        latitude: -22.9,
        longitude: -43.2,
      } as CollectionPoint,
    ],
    parameters: {
      startTime: '2024-01-15T00:00:00Z',
      endTime: '2024-01-15T23:59:59Z',
      radarIds: ['RDR001'],
      timezone: 'America/Sao_Paulo',
    },
    filters: {
      applyFilters: false,
      selectedPlate: '',
      selectedLocations: [],
      selectedRadars: [],
    },
  })

  expect(report).toBe(blob)
  expect(api.post).toHaveBeenCalledWith(
    '/pdf/radar-search',
    {
      file_type: 'CSV',
      detections: [
        {
          plate: 'ABC1D23',
          timestamp: '2024-01-15T10:00:00Z',
          equipment_code: 'RDR001',
          location: 'Local',
          latitude: -22.9,
          longitude: -43.2,
          lane: '',
          speed: 60,
        },
      ],
      radars: [
        {
          equipment_code: 'RDR001',
          location: 'Local',
          latitude: -22.9,
          longitude: -43.2,
        },
      ],
      parameters: {
        start_time: '2024-01-15T00:00:00Z',
        end_time: '2024-01-15T23:59:59Z',
        radar_ids: ['RDR001'],
        timezone: 'America/Sao_Paulo',
      },
      filters: {
        apply_filters: false,
        selected_plate: '',
        selected_locations: [],
        selected_radars: [],
      },
    },
    { responseType: 'blob' },
  )
})
