import { toast } from 'sonner'

import {
  buildSolicitantePayload,
  mapOutToDraft,
} from '@/app/(app)/demandas/[ticketId]/components/ticket-detail-tab-solicitante'

jest.mock('sonner', () => ({ toast: { error: jest.fn() } }))

const solicitante = {
  ticket_id: 't1',
  operation_id: 'op',
  requester_operation: 'Órgão',
  requester: { name: 'Agente', phone: null, email: null },
  focal_points: [],
}

beforeEach(() => jest.clearAllMocks())

it.failing(
  'levantamento prévio sem e-mail abre a edição com o e-mail vazio',
  () => {
    expect(mapOutToDraft(solicitante).requester.email).toBe('')
  },
)

it.failing('levantamento prévio salva o requisitante sem e-mail', () => {
  const payload = buildSolicitantePayload(mapOutToDraft(solicitante), {
    emailRequired: false,
  })

  expect(payload?.requester.email).toBeNull()
  expect(toast.error).not.toHaveBeenCalled()
})

it.failing('demais tipos continuam exigindo o e-mail do requisitante', () => {
  const payload = buildSolicitantePayload(mapOutToDraft(solicitante), {
    emailRequired: true,
  })

  expect(payload).toBeNull()
  expect(toast.error).toHaveBeenCalledWith('Informe o e-mail do requisitante.')
})
