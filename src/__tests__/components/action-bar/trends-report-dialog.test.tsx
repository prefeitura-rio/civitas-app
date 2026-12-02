import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import { DownloadReportDialog } from '@/app/(app)/veiculos/busca-por-placa/veiculo/components/action-bar/components/download-report-dialog'
import { generateTrendsPDFReport } from '@/http/cars/trends/generate-trends-pdf-report'
import { downloadFile } from '@/utils/download-file'

const mockConfig = { enableTrendsReport: true }
jest.mock('@/config', () => ({
  get config() {
    return mockConfig
  },
}))

jest.mock('@/hooks/useContexts/use-map-context', () => ({
  useMap: () => ({
    layers: {
      trips: {
        trips: [{ points: [] }],
        isLoading: false,
      },
    },
  }),
}))

jest.mock('@/hooks/useParams/useCarPathsSearchParams', () => ({
  useCarPathsSearchParams: () => ({
    formattedSearchParams: {
      plate: 'ABC1D23',
      from: '2026-03-01T00:00:00Z',
      to: '2026-03-10T23:59:59Z',
    },
  }),
}))

jest.mock('@/hooks/useQueries/useCollectionPoints', () => ({
  useCollectionPoints: () => ({
    data: [{ cetRioCode: 'RDR001' }],
    isLoading: false,
  }),
}))

jest.mock('@/hooks/useQueries/useReportVehicle', () => ({
  useReportVehicle: () => ({
    vehicle: null,
    isPending: false,
  }),
}))

jest.mock(
  '@/app/(app)/veiculos/busca-por-placa/veiculo/components/action-bar/components/download-report-dialog/components/joint-plates-report-download-progress-alert',
  () => ({
    __esModule: true,
    default: () => null,
  }),
)

jest.mock(
  '@/app/(app)/veiculos/busca-por-placa/veiculo/components/action-bar/components/download-report-dialog/components/trips-report-dialog-content',
  () => ({
    TripsReportDialogContent: () => null,
  }),
)

jest.mock('@/http/cars/trends/generate-trends-pdf-report', () => ({
  generateTrendsPDFReport: jest.fn(),
}))

jest.mock('@/utils/download-file', () => ({
  downloadFile: jest.fn(),
}))

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

describe('DownloadReportDialog - Relatório de Tendências', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockConfig.enableTrendsReport = true
  })

  it('esconde Relatório de Tendências quando a feature flag está desligada', () => {
    mockConfig.enableTrendsReport = false
    render(<DownloadReportDialog />, { wrapper: createWrapper() })

    fireEvent.click(screen.getByRole('button'))

    expect(
      screen.getByLabelText('Relatório de Placas Conjuntas'),
    ).toBeInTheDocument()
    expect(
      screen.queryByLabelText('Relatório de Tendências'),
    ).not.toBeInTheDocument()
  })

  it('exibe Relatório de Tendências junto com Pontos de Detecção e Placas Conjuntas e trava formato em PDF', () => {
    render(<DownloadReportDialog />, { wrapper: createWrapper() })

    fireEvent.click(screen.getByRole('button'))

    expect(
      screen.getByLabelText('Relatório de Pontos de Detecção (viagens)'),
    ).toBeInTheDocument()
    expect(
      screen.getByLabelText('Relatório de Placas Conjuntas'),
    ).toBeInTheDocument()

    const tendenciasRadio = screen.getByLabelText('Relatório de Tendências')
    expect(tendenciasRadio).toBeInTheDocument()

    const csvRadio = screen.getByLabelText('CSV')
    fireEvent.click(csvRadio)
    expect(csvRadio).toBeChecked()

    fireEvent.click(tendenciasRadio)

    expect(screen.getByLabelText('PDF')).toBeChecked()
    expect(csvRadio).toBeDisabled()
  })

  it('gera e baixa o PDF de tendências ao clicar em Gerar relatório', async () => {
    const fakeBlob = new Blob(['%PDF-1.4'], { type: 'application/pdf' })
    ;(generateTrendsPDFReport as jest.Mock).mockResolvedValue({
      blob: fakeBlob,
      filename: '20261130.213000123.pdf',
    })

    render(<DownloadReportDialog />, { wrapper: createWrapper() })

    fireEvent.click(screen.getByRole('button'))
    fireEvent.click(screen.getByLabelText('Relatório de Tendências'))
    fireEvent.click(screen.getByRole('button', { name: /gerar relatório/i }))

    await waitFor(() => {
      expect(generateTrendsPDFReport).toHaveBeenCalledWith({
        plate: 'ABC1D23',
        startTime: '2026-03-01T00:00:00Z',
        endTime: '2026-03-10T23:59:59Z',
        analisesAprofundadas: true,
      })
    })

    await waitFor(() => {
      expect(downloadFile).toHaveBeenCalledWith(
        fakeBlob,
        '20261130.213000123.pdf',
      )
    })
  })

  it('exibe erro e botão Fechar quando a geração falha', async () => {
    ;(generateTrendsPDFReport as jest.Mock).mockRejectedValue(
      new Error('Falha de rede'),
    )

    render(<DownloadReportDialog />, { wrapper: createWrapper() })

    fireEvent.click(screen.getByRole('button'))
    fireEvent.click(screen.getByLabelText('Relatório de Tendências'))
    fireEvent.click(screen.getByRole('button', { name: /gerar relatório/i }))

    await waitFor(() => {
      expect(
        screen.getByText(
          'Erro ao gerar relatório de tendências. Por favor, tente novamente.',
        ),
      ).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /fechar/i }))

    await waitFor(() => {
      expect(
        screen.queryByText(
          'Erro ao gerar relatório de tendências. Por favor, tente novamente.',
        ),
      ).not.toBeInTheDocument()
    })
  })

  it('gera no modo resumido quando a opção Resumido é selecionada', async () => {
    ;(generateTrendsPDFReport as jest.Mock).mockResolvedValue({
      blob: new Blob(['%PDF-1.4'], { type: 'application/pdf' }),
      filename: '20261201.120000000.pdf',
    })

    render(<DownloadReportDialog />, { wrapper: createWrapper() })

    fireEvent.click(screen.getByRole('button'))
    fireEvent.click(screen.getByLabelText('Relatório de Tendências'))
    const completo = screen.getByRole('radio', { name: /^Completo/ })
    const resumido = screen.getByRole('radio', { name: /^Resumido/ })
    expect(completo).toBeChecked()
    expect(resumido).not.toBeChecked()
    expect(
      screen.getByRole('button', {
        name: 'Ver detalhes do relatório Completo',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: 'Ver detalhes do relatório Resumido',
      }),
    ).toBeInTheDocument()

    fireEvent.click(resumido)
    expect(resumido).toBeChecked()
    expect(completo).not.toBeChecked()
    fireEvent.click(screen.getByRole('button', { name: /gerar relatório/i }))

    await waitFor(() => {
      expect(generateTrendsPDFReport).toHaveBeenCalledWith(
        expect.objectContaining({ analisesAprofundadas: false }),
      )
    })
  })

  it('mostra o escopo do relatório só para o relatório de tendências', () => {
    render(<DownloadReportDialog />, { wrapper: createWrapper() })

    fireEvent.click(screen.getByRole('button'))
    expect(screen.queryByText('Escopo do relatório:')).not.toBeInTheDocument()
    fireEvent.click(screen.getByLabelText('Relatório de Tendências'))
    expect(screen.getByText('Escopo do relatório:')).toBeInTheDocument()
  })
})
