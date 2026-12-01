import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ServicosExpandedForm } from '@/app/(app)/demandas/[ticketId]/components/ticket-servicos-expanded-form'
import { normalizeTicketServicosOut } from '@/http/tickets/ticket-servicos'

jest.mock('@/components/custom/collection-point-picker', () => ({
  CollectionPointPickerField: () => null,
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

it.failing('mostra e edita os equipamentos em campos de texto', async () => {
  const onChange = jest.fn()
  render(
    <ServicosExpandedForm
      kind="radar_search"
      index={0}
      draft={draft}
      onChange={onChange}
    />,
  )

  expect(screen.getByLabelText('Equipamento 1')).toHaveValue('0000218')

  await userEvent.click(
    screen.getByRole('button', { name: 'Adicionar equipamento' }),
  )

  expect(
    onChange.mock.calls.at(-1)[0].radar_search[0].collection_point_ids,
  ).toEqual(['0000218', ''])
})
