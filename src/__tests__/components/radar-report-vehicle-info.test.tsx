import { render, screen } from '@testing-library/react'

import { RadarReportDocument } from '@/app/(app)/veiculos/busca-por-radar/resultado/components/report/document'
import type { CollectionPoint } from '@/models/entities'

jest.mock('@react-pdf/renderer', () => ({
  StyleSheet: { create: (styles: unknown) => styles },
  Document: 'div',
  Page: 'div',
  Text: 'span',
  View: 'div',
}))
jest.mock('@/components/custom/report-header', () => ({
  ReportHeader: () => null,
}))
jest.mock('@/components/custom/report-footer', () => ({
  ReportFooter: () => null,
}))
jest.mock(
  '@/app/(app)/veiculos/busca-por-radar/resultado/components/report/components/cover',
  () => ({ RadarReportCover: () => null }),
)
jest.mock(
  '@/app/(app)/veiculos/busca-por-radar/resultado/components/report/components/radar-report-empty-result',
  () => ({ RadarReportEmptyResult: () => null }),
)

it('shows vehicle information in the PDF without speed or equipment columns', () => {
  render(
    <RadarReportDocument
      parameters={{
        from: new Date('2024-01-15T00:00:00Z'),
        to: new Date('2024-01-15T23:59:59Z'),
        radarIds: ['RDR001'],
      }}
      data={[
        {
          location: 'Local Teste',
          radars: [
            {
              cetRioCode: 'RDR001',
              latitude: -22.9,
              longitude: -43.2,
            } as CollectionPoint,
          ],
          detections: [
            {
              plate: 'ABC1D23',
              timestamp: '2024-01-15T10:00:00Z',
              equipmentCode: 'RDR001',
              speed: 60,
              location: 'Local Teste',
              latitude: -22.9,
              longitude: -43.2,
              lane: '',
              vehicleInfo: 'GOL 2020\nPRATA',
            },
          ],
        },
      ]}
    />,
  )

  expect(screen.getByText('Informações do veículo')).toBeInTheDocument()
  expect(
    screen.getByText('GOL 2020\nPRATA', { normalizer: (text) => text }),
  ).toBeInTheDocument()
  expect(screen.queryByText('Velocidade [Km/h]')).not.toBeInTheDocument()
  expect(screen.queryByText('Equipamento')).not.toBeInTheDocument()
})

it('preserva a ordem das detecções e mostra as informações do veículo em cada linha', () => {
  const detection = {
    plate: 'ABC1D23',
    timestamp: '2024-01-15T10:00:00Z',
    equipmentCode: 'RDR001',
    speed: 60,
    location: 'Local Teste',
    latitude: -22.9,
    longitude: -43.2,
    lane: '',
    vehicleInfo: 'GOL 2020\nPRATA',
  }
  const { container } = render(
    <RadarReportDocument
      parameters={{
        from: new Date('2024-01-15T00:00:00Z'),
        to: new Date('2024-01-15T23:59:59Z'),
        radarIds: ['RDR001'],
      }}
      data={[
        {
          location: 'Local Teste',
          radars: [
            {
              cetRioCode: 'RDR001',
              latitude: -22.9,
              longitude: -43.2,
            } as CollectionPoint,
          ],
          detections: [
            detection,
            {
              ...detection,
              plate: 'XYZ9876',
              vehicleInfo: 'ONIX 2021\nBRANCO',
            },
            { ...detection, timestamp: '2024-01-15T11:00:00Z' },
            { ...detection, timestamp: '2024-01-15T12:00:00Z' },
          ],
        },
      ]}
    />,
  )

  const rows = Array.from(container.querySelectorAll('div')).filter(
    (element) =>
      element.children.length === 3 &&
      Array.from(element.children).every((child) => child.tagName === 'SPAN'),
  )
  expect(rows.slice(1).map((row) => row.children[1].textContent)).toEqual([
    'ABC1D23',
    'XYZ9876',
    'ABC1D23',
    'ABC1D23',
  ])
  expect(rows.slice(1).map((row) => row.children[2].textContent)).toEqual([
    'GOL 2020\nPRATA',
    'ONIX 2021\nBRANCO',
    'GOL 2020\nPRATA',
    'GOL 2020\nPRATA',
  ])
})
