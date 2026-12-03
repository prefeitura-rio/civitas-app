import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ServicosExpandedForm } from '@/app/(app)/demandas/[ticketId]/components/ticket-servicos-expanded-form'
import { normalizeTicketServicosOut } from '@/http/tickets/ticket-servicos'

jest.mock('@/hooks/useQueries/useCollectionPoints', () => ({
  useCollectionPoints: () => ({
    data: [
      {
        cetRioCode: '0000218',
        location: 'Av. Brasil',
        district: 'Bonsucesso',
        direction: 'Centro',
      },
      { cetRioCode: '0000219', location: 'Rua A', district: 'Centro' },
    ],
  }),
}))

const draft = normalizeTicketServicosOut({
  radar_search: [
    {
      id: 'r1',
      created_at: '2026-11-30T10:00:00Z',
      period_start: null,
      period_end: null,
      plate: null,
      collection_point_ids: ['0000218'],
      orientation: null,
    },
  ],
} as never)

it('mostra e edita os equipamentos em comboboxes', async () => {
  const onChange = jest.fn()
  render(
    <ServicosExpandedForm
      kind="radar_search"
      index={0}
      draft={draft}
      onChange={onChange}
    />,
  )

  expect(screen.getByLabelText('Equipamento 1')).toHaveTextContent('0000218')
  expect(
    screen.getByText('Av. Brasil, Bonsucesso · Centro'),
  ).toBeInTheDocument()

  await userEvent.click(
    screen.getByRole('button', { name: 'Adicionar equipamento' }),
  )

  expect(
    onChange.mock.calls.at(-1)[0].radar_search[0].collection_point_ids,
  ).toEqual(['0000218', ''])
})
