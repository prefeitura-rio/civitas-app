import {
  completionErrorsForServiceRow,
  radarSearchPeriodErrors,
} from '@/app/(app)/demandas/[ticketId]/ticket-servicos-completion'
import { ticketServicosToReplacePayload } from '@/app/(app)/demandas/[ticketId]/ticket-servicos-mapper'
import {
  buildTicketCreatePayload,
  mapTicketOutToCreateForm,
} from '@/app/(app)/demandas/criar/ticket-create/ticket-create.mapper'
import { getConditionalFieldErrors } from '@/app/(app)/demandas/criar/ticket-create/ticket-create-conditional-fields'
import {
  serviceRadarSearchSchema,
  type TicketCreateForm,
} from '@/app/(app)/demandas/criar/ticket-create/ticket-create-schema'
import type { TicketOut } from '@/http/tickets/get-ticket-by-id'
import { normalizeTicketServicosOut } from '@/http/tickets/ticket-servicos'

const radar = {
  period_start: '2026-11-30T08:00',
  period_end: '2026-11-30T12:30',
  plate: 'ABC-1D23',
  collection_point_ids: ['0000218', '0000219'],
  orientation: 'Verificar passagem',
}

function createForm(radarSearch: unknown[]) {
  return {
    has_press_alias: false,
    has_correspondence_address: false,
    nature_id: 'natureza',
    requester: { name: 'Agente', phone: '21999999999', email: 'a@b.com' },
    focal_points: [],
    plate_search: [],
    radar_search: radarSearch,
    electronic_fence: [],
    image_search: [],
    correlated_plates: [],
    joint_plates: [],
    image_reservation: [],
    image_analysis: [],
    other: [],
    atlas_civitas: [],
  } as unknown as TicketCreateForm
}

describe('Busca por radar: formulário de criação e conversão', () => {
  it('não exige parâmetros da busca por radar ao salvar a demanda', () => {
    expect(
      getConditionalFieldErrors(createForm([{ collection_point_ids: [] }]), {
        requesterEmailRequired: true,
      }),
    ).toEqual({})
  })

  it('rejeita período de mais de 5 horas', () => {
    const result = serviceRadarSearchSchema.safeParse({
      ...radar,
      period_end: '2026-11-30T13:01',
    })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe(
      'O intervalo máximo permitido é de 5 horas',
    )
  })

  it('envia uma placa e os equipamentos, sem os campos antigos', () => {
    const payload = buildTicketCreatePayload(createForm([radar]))

    expect(payload.radar_search[0]).toEqual({
      period_start: expect.any(String),
      period_end: expect.any(String),
      plate: 'ABC1D23',
      collection_point_ids: ['0000218', '0000219'],
      orientation: 'Verificar passagem',
    })
  })

  it('a conversão carrega placa e equipamentos do levantamento', () => {
    const ticket = {
      requester: { name: 'Agente', email: 'a@b.com' },
      has_press_alias: false,
      focal_points: [],
      radar_search: [
        {
          id: 'r1',
          created_at: '2026-11-30T10:00:00Z',
          period_start: null,
          period_end: null,
          plate: 'ABC1D23',
          collection_point_ids: ['0000218'],
          orientation: null,
        },
      ],
    } as unknown as TicketOut

    const form = mapTicketOutToCreateForm(ticket, {
      linked_ticket_id: 'lp',
      ticket_type_id: 'conventional',
    })

    expect(form.radar_search[0]).toMatchObject({
      plate: 'ABC1D23',
      collection_point_ids: ['0000218'],
    })
  })
})

describe('Busca por radar: tela da demanda', () => {
  const draft = (completed: boolean, collectionPointIds: string[]) =>
    normalizeTicketServicosOut({
      radar_search: [
        {
          id: 'r1',
          created_at: '2026-11-30T10:00:00Z',
          completed,
          period_start: '2026-11-30T11:00:00Z',
          period_end: '2026-11-30T12:00:00Z',
          plate: 'ABC1D23',
          collection_point_ids: collectionPointIds,
          orientation: 'Ver',
        },
      ],
    } as never)

  it('salva a placa e os equipamentos', () => {
    const payload = ticketServicosToReplacePayload(draft(false, ['0000218']))

    expect(payload.radar_search[0]).toEqual({
      id: 'r1',
      completed: false,
      period_start: '2026-11-30T11:00:00Z',
      period_end: '2026-11-30T12:00:00Z',
      plate: 'ABC1D23',
      collection_point_ids: ['0000218'],
      orientation: 'Ver',
    })
  })

  it('concluir exige equipamento, não mais o endereço do radar', () => {
    expect(
      completionErrorsForServiceRow(draft(true, []), 'radar_search', 0),
    ).toEqual({ collection_point_ids: 'Campo obrigatório' })
  })

  it('acusa período fora da regra em qualquer serviço, concluído ou não', () => {
    const servicos = normalizeTicketServicosOut({
      radar_search: [
        {
          id: 'antigo',
          created_at: '2026-11-30T10:00:00Z',
          completed: false,
          period_start: '2026-11-30T06:00:00Z',
          period_end: '2026-11-30T12:00:00Z',
          plate: null,
          collection_point_ids: [],
          orientation: null,
        },
        {
          id: 'ok',
          created_at: '2026-11-30T10:00:00Z',
          completed: false,
          period_start: '2026-11-30T11:00:00Z',
          period_end: '2026-11-30T12:00:00Z',
          plate: null,
          collection_point_ids: [],
          orientation: null,
        },
      ],
    } as never)

    expect(radarSearchPeriodErrors(servicos)).toEqual([
      {
        rowId: 'antigo',
        errors: { period_start: 'O intervalo máximo permitido é de 5 horas' },
      },
    ])
  })
})
