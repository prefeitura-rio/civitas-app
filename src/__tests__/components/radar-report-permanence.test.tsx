import { render, screen } from '@testing-library/react'

import { RadarReportDocument } from '@/app/(app)/veiculos/busca-por-radar/resultado/components/report/document'
import { RadarReportDocument as EnhancedRadarReportDocument } from '@/app/(app)/veiculos/busca-por-radar/resultado-enriquecido/components/report/document'

jest.mock('@react-pdf/renderer', () => ({
  StyleSheet: { create: (styles: unknown) => styles },
  Font: { register: jest.fn(), registerHyphenationCallback: jest.fn() },
  Document: 'div',
  Page: 'div',
  Text: 'span',
  View: 'div',
  Image: 'img',
}))
jest.mock('@/components/custom/report-header', () => ({
  ReportHeader: () => null,
}))
jest.mock('@/components/custom/report-footer', () => ({
  ReportFooter: () => null,
}))
jest.mock(
  '@/app/(app)/veiculos/busca-por-radar/resultado/components/report/components/cover',
  () => ({
    RadarReportCover: ({ totalPlates }: { totalPlates: number }) => (
      <span>Total de placas detectadas: {totalPlates}</span>
    ),
  }),
)
jest.mock(
  '@/app/(app)/veiculos/busca-por-radar/resultado-enriquecido/components/report/components/cover',
  () => ({
    RadarReportCover: ({ totalPlates }: { totalPlates: number }) => (
      <span>Total de placas detectadas: {totalPlates}</span>
    ),
  }),
)

const radar = {
  cetRioCode: '123',
  company: null,
  latitude: -22.9,
  longitude: -43.2,
  location: 'Rua de teste',
  district: null,
  direction: null,
  lane: null,
  lastDetectionTime: null,
  activeInLast24Hours: true,
}
const detection = {
  plate: 'ABC1D23',
  timestamp: '2026-11-17T10:00:00-03:00',
  speed: 0,
  equipmentCode: '123',
  location: 'Rua de teste',
  latitude: -22.9,
  longitude: -43.2,
  lane: '',
  brandModel: '',
  color: '',
  modelYear: '',
}

it.each([
  { search: 'busca normal', Report: RadarReportDocument },
  { search: 'busca enriquecida', Report: EnhancedRadarReportDocument },
])(
  '$search: consolidates a stay on its first reading with the end date and count',
  ({ Report }) => {
    render(
      <Report
        parameters={{ from: new Date(), to: new Date(), radarIds: ['123'] }}
        data={[
          {
            location: 'Rua de teste',
            radars: [radar],
            detections: [
              {
                ...detection,
                timestamp: '2026-11-18T00:10:00',
                parado: true,
                minutos_parado: 15,
                total_deteccoes_parado: 4,
              },
              {
                ...detection,
                timestamp: '2026-11-17T23:55:00',
              },
              {
                ...detection,
                plate: 'EFG4H56',
                timestamp: '2026-11-17T23:56:00',
              },
            ],
          },
        ]}
      />,
    )

    expect(screen.getByText('Possivelmente parado até')).toBeInTheDocument()
    expect(screen.queryByText('18/11/2026 00:10:00')).not.toBeInTheDocument()
    expect(screen.getAllByText('ABC1D23')).toHaveLength(1)
    expect(
      screen.getByText('18/11/2026 00:10:00\n4 detecções', {
        normalizer: (text) => text,
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('17/11/2026 23:55:00')).toBeInTheDocument()
    expect(screen.getByText('17/11/2026 23:56:00')).toBeInTheDocument()
    expect(screen.getByText('—')).toBeInTheDocument()
    expect(
      screen.queryByText(/não confirma que o veículo ficou parado/),
    ).not.toBeInTheDocument()
  },
)

describe.each([
  { search: 'busca normal', Report: RadarReportDocument },
  { search: 'busca enriquecida', Report: EnhancedRadarReportDocument },
])('$search: total de placas distintas', ({ Report }) => {
  it.each([
    { plates: ['ABC1D23', 'ABC1D23', 'EFG4H56'], expected: 2 },
    { plates: ['ABC1D23', ' abc1d23 ', '', '   '], expected: 1 },
    { plates: ['', '   '], expected: 0 },
    { plates: [], expected: 0 },
  ])('conta $expected placas em $plates', ({ plates, expected }) => {
    render(
      <Report
        parameters={{ from: new Date(), to: new Date(), radarIds: ['123'] }}
        data={[
          {
            location: 'Rua de teste',
            radars: [radar],
            detections: plates.map((plate, index) => ({
              ...detection,
              plate,
              timestamp: `2026-11-17T10:0${index}:00-03:00`,
            })),
          },
        ]}
      />,
    )

    expect(
      screen.getByText(`Total de placas detectadas: ${expected}`),
    ).toBeInTheDocument()
  })
})
