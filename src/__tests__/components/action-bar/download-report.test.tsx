import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { toast } from 'sonner'

import { DownloadReport } from '@/app/(app)/veiculos/busca-por-radar/resultado/components/action-bar/components/download-report'
import type { DetectionDTO } from '@/hooks/useQueries/useRadarsSearch'
import type { UseSearchByRadarResultDynamicFilter } from '@/hooks/useSearchByRadarResultDynamicFilter'
import { generateRadarReport } from '@/http/cars/radar/generate-radar-report'
import { downloadFile } from '@/utils/download-file'

jest.mock('@/http/cars/radar/generate-radar-report', () => ({
  generateRadarReport: jest.fn(),
}))
jest.mock('@/utils/download-file', () => ({ downloadFile: jest.fn() }))
jest.mock('sonner', () => ({ toast: { error: jest.fn() } }))
jest.mock('@/hooks/useParams/useCarRadarSearchParams', () => ({
  useCarRadarSearchParams: () => ({
    formattedSearchParams: {
      date: { from: '2024-01-15T00:00:00Z', to: '2024-01-15T23:59:59Z' },
      plate: 'ABC1234',
      radarIds: ['RDR001'],
    },
  }),
}))
jest.mock('@/hooks/useQueries/useCollectionPoints', () => ({
  useCollectionPoints: () => ({
    data: [
      {
        cetRioCode: 'RDR001',
        location: 'Local Teste - FX 01',
        latitude: -22.9,
        longitude: -43.2,
      },
      {
        cetRioCode: 'RDR002',
        location: 'Outro local',
        latitude: -22.8,
        longitude: -43.1,
      },
    ],
  }),
}))

const detection: DetectionDTO = {
  plate: 'ABC1234',
  timestamp: '2024-01-15T10:00:00Z',
  location: 'Local Teste',
  equipmentCode: 'RDR001',
  speed: 60,
  lane: 'FX 01',
  latitude: -22.9,
  longitude: -43.2,
}
const otherDetection: DetectionDTO = { ...detection, plate: 'XYZ9876' }
const filters: UseSearchByRadarResultDynamicFilter = {
  filteredData: [detection],
  setFilteredData: jest.fn(),
  selectedPlate: 'ABC1234',
  setSelectedPlate: jest.fn(),
  selectedLocations: ['Local Teste'],
  setSelectedLocations: jest.fn(),
  selectedRadars: ['RDR001'],
  setSelectedRadars: jest.fn(),
  locationOptions: ['Local Teste'],
}
const blob = new Blob(['report'])

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(generateRadarReport).mockResolvedValue(blob)
})

function openDialog() {
  render(
    <DownloadReport
      data={[detection, otherDetection]}
      isLoading={false}
      filters={filters}
    />,
  )
  fireEvent.click(screen.getByRole('button'))
}

it('mantém as opções PDF, CSV e aplicação de filtros', () => {
  openDialog()
  expect(
    screen.getByText('Relatório de Busca por Equipamento'),
  ).toBeInTheDocument()
  for (const label of ['PDF', 'CSV', 'Sim', 'Não']) {
    expect(screen.getByLabelText(label)).toBeInTheDocument()
  }
})

it('pede o PDF ao back com as detecções filtradas e baixa o arquivo recebido', async () => {
  openDialog()
  fireEvent.click(screen.getByRole('button', { name: /obter relatório/i }))
  await waitFor(() =>
    expect(downloadFile).toHaveBeenCalledWith(
      blob,
      'busca_por_equipamento.pdf',
    ),
  )
  expect(generateRadarReport).toHaveBeenCalledTimes(1)
  expect(generateRadarReport).toHaveBeenCalledWith({
    fileType: 'PDF',
    detections: [detection],
    radars: [
      {
        cetRioCode: 'RDR001',
        location: 'Local Teste - FX 01',
        latitude: -22.9,
        longitude: -43.2,
      },
    ],
    parameters: {
      startTime: '2024-01-15T00:00:00.000Z',
      endTime: '2024-01-15T23:59:59.000Z',
      radarIds: ['RDR001'],
      plate: 'ABC1234',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
    filters: {
      applyFilters: true,
      selectedPlate: 'ABC1234',
      selectedLocations: ['Local Teste'],
      selectedRadars: ['RDR001'],
    },
  })
})

it('envia todas as detecções quando o usuário desliga os filtros dinâmicos', async () => {
  openDialog()
  fireEvent.click(screen.getByLabelText('Não'))
  fireEvent.click(screen.getByRole('button', { name: /obter relatório/i }))
  await waitFor(() =>
    expect(generateRadarReport).toHaveBeenCalledWith(
      expect.objectContaining({
        detections: [detection, otherDetection],
        filters: expect.objectContaining({ applyFilters: false }),
      }),
    ),
  )
})

it('pede o CSV ao back em uma chamada e baixa o arquivo recebido', async () => {
  openDialog()
  fireEvent.click(screen.getByLabelText('CSV'))
  fireEvent.click(screen.getByRole('button', { name: /obter relatório/i }))
  await waitFor(() =>
    expect(downloadFile).toHaveBeenCalledWith(
      blob,
      'busca_por_equipamento.csv',
    ),
  )
  expect(generateRadarReport).toHaveBeenCalledTimes(1)
  expect(generateRadarReport).toHaveBeenCalledWith(
    expect.objectContaining({ fileType: 'CSV' }),
  )
})

it('bloqueia downloads repetidos enquanto o back prepara o relatório', async () => {
  let finish!: (value: Blob) => void
  jest.mocked(generateRadarReport).mockReturnValue(
    new Promise((resolve) => {
      finish = resolve
    }),
  )
  openDialog()
  fireEvent.click(screen.getByRole('button', { name: /obter relatório/i }))
  const preparing = screen.getByRole('button', {
    name: /preparando relatório/i,
  })
  expect(preparing).toBeDisabled()
  fireEvent.click(preparing)
  expect(generateRadarReport).toHaveBeenCalledTimes(1)
  finish(blob)
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: /obter relatório/i }),
    ).toBeEnabled(),
  )
})

it('permite tentar novamente após uma falha sem baixar arquivo inválido', async () => {
  jest
    .mocked(generateRadarReport)
    .mockRejectedValueOnce(new Error('Unavailable'))
  openDialog()
  fireEvent.click(screen.getByRole('button', { name: /obter relatório/i }))
  await waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith(
      'Não foi possível gerar o relatório. Tente novamente.',
    ),
  )
  expect(downloadFile).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: /obter relatório/i }))
  await waitFor(() =>
    expect(downloadFile).toHaveBeenCalledWith(
      blob,
      'busca_por_equipamento.pdf',
    ),
  )
})

it('desabilita o botão enquanto a busca está carregando', () => {
  render(<DownloadReport data={[]} isLoading filters={filters} />)
  expect(screen.getByRole('button')).toBeDisabled()
})
