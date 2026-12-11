import { render } from '@testing-library/react'

import { EnhancePlatesInfo } from '@/app/(app)/veiculos/busca-por-radar/resultado/components/action-bar/components/enhance-plates-info'
import type { UseSearchByRadarResultDynamicFilter } from '@/hooks/useSearchByRadarResultDynamicFilter'

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }))
jest.mock('@/hooks/useParams/useCarRadarSearchParams', () => ({
  useCarRadarSearchParams: () => ({ formattedSearchParams: undefined }),
}))
jest.mock('@/hooks/useQueries/useCortexRemainingCredits', () => ({
  useCortexRemainingCredits: () => ({ data: { remaining_credit: 90 } }),
}))
jest.mock('@/hooks/useQueries/useVehiclesCreditsRequired', () => ({
  useVehiclesCreditsRequired: () => ({ data: { credits: 1 } }),
}))

it('deixa a entrada para o relatório enriquecido apagada e desabilitada', () => {
  const { container } = render(
    <EnhancePlatesInfo
      isLoading={false}
      plates={['ABC1234']}
      filters={{} as UseSearchByRadarResultDynamicFilter}
      data={[]}
    />,
  )

  const button = container.querySelector('button[disabled]')
  expect(button).toBeDisabled()
  expect(button?.parentElement).toHaveClass('opacity-30', 'grayscale')
})
