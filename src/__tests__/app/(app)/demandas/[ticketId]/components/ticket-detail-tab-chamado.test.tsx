import { toast } from 'sonner'

import { buildChamadoPayload } from '@/app/(app)/demandas/[ticketId]/components/ticket-detail-tab-chamado'
import type { TicketFichaUpdateIn } from '@/http/tickets/ticket-ficha'

jest.mock('sonner', () => ({ toast: { error: jest.fn() } }))

function draft(overrides: Partial<TicketFichaUpdateIn> = {}) {
  return {
    ticket_type_id: 'conv',
    official_letter_number: null,
    procedure_number: null,
    nature_id: null,
    has_press_alias: true,
    press_alias: null,
    article_link: null,
    sei_process_number: null,
    sei_process_link: null,
    ...overrides,
  } as TicketFichaUpdateIn
}

beforeEach(() => jest.clearAllMocks())

it.failing(
  'apelido na imprensa ligado sem apelido nem link não chega a salvar',
  () => {
    expect(buildChamadoPayload(draft())).toBeNull()
    expect(toast.error).toHaveBeenCalledWith(
      'Informe o apelido na imprensa ou o link da matéria.',
    )
  },
)

it.failing('apelido na imprensa ligado com o link basta', () => {
  expect(
    buildChamadoPayload(draft({ article_link: 'https://a.b/c' }))?.article_link,
  ).toBe('https://a.b/c')
  expect(toast.error).not.toHaveBeenCalled()
})
