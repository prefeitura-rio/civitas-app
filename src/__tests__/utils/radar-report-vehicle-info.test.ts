import { getRadarReportVehicle } from '@/http/cars/plate/get-radar-report-vehicle'
import { queryClient } from '@/lib/react-query'
import { getRadarReportVehicleInfo } from '@/utils/radar-report-vehicle-info'

jest.mock('@/http/cars/plate/get-radar-report-vehicle', () => ({
  getRadarReportVehicle: jest.fn(),
}))
jest.mock('@/lib/react-query', () => ({
  queryClient: { fetchQuery: jest.fn() },
}))

beforeEach(() => {
  jest.clearAllMocks()
  jest
    .mocked(queryClient.fetchQuery)
    .mockImplementation(({ queryFn }: any) => queryFn())
})

it('formats the vehicle returned by the report endpoint', async () => {
  jest.mocked(getRadarReportVehicle).mockResolvedValue({
    model: 'Gol Highline',
    year: '2015',
    color: 'Prata',
  })

  await expect(getRadarReportVehicleInfo('ABC1D23')).resolves.toBe(
    'GOL HIGHLINE 2015\nPRATA',
  )
  expect(getRadarReportVehicle).toHaveBeenCalledWith('ABC1D23')
})

it('omits fields that are empty', async () => {
  jest.mocked(getRadarReportVehicle).mockResolvedValue({
    model: '',
    year: '2015',
    color: null,
  })

  await expect(getRadarReportVehicleInfo('ABC1D23')).resolves.toBe('2015')
})

it('shows no information when both sources have no vehicle', async () => {
  jest.mocked(getRadarReportVehicle).mockResolvedValue(null)

  await expect(getRadarReportVehicleInfo('ABC1D23')).resolves.toBe(
    'Não informado',
  )
})

it('shows no information when the report endpoint fails', async () => {
  jest.mocked(getRadarReportVehicle).mockRejectedValue(new Error('Unavailable'))

  await expect(getRadarReportVehicleInfo('ABC1D23')).resolves.toBe(
    'Não informado',
  )
})
