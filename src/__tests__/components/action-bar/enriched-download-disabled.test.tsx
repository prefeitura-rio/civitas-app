import { render } from '@testing-library/react'

import { DownloadReport } from '@/app/(app)/veiculos/busca-por-radar/resultado-enriquecido/components/action-bar/components/download-report'
import type { UseSearchByRadarEnhancedResultDynamicFilter } from '@/hooks/useSearchByRadarEnhancedResultDynamicFilter'

jest.mock('@/hooks/useParams/useCarRadarSearchParams', () => ({
  useCarRadarSearchParams: () => ({ formattedSearchParams: undefined }),
}))
jest.mock('@/hooks/useQueries/useCollectionPoints', () => ({
  useCollectionPoints: () => ({ data: [] }),
}))
jest.mock('@react-pdf/renderer', () => ({ pdf: jest.fn() }))
jest.mock(
  '@/app/(app)/veiculos/busca-por-radar/resultado-enriquecido/components/report/document',
  () => ({ RadarReportDocument: () => null }),
)

it('deixa o botão do relatório enriquecido visivelmente apagado e desabilitado', () => {
  const { container } = render(
    <DownloadReport
      data={[]}
      filters={{} as UseSearchByRadarEnhancedResultDynamicFilter}
      isLoading={false}
    />,
  )

  const button = container.querySelector('button[disabled]')
  expect(button).toBeDisabled()
  expect(button?.parentElement).toHaveClass('opacity-30', 'grayscale')
})
