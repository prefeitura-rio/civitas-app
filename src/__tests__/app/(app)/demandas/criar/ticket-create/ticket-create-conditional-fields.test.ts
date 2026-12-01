import { getConditionalFieldErrors } from '@/app/(app)/demandas/criar/ticket-create/ticket-create-conditional-fields'
import type { TicketCreateForm } from '@/app/(app)/demandas/criar/ticket-create/ticket-create-schema'

function form(overrides: Partial<TicketCreateForm> = {}) {
  return {
    has_press_alias: false,
    press_alias: '',
    article_link: '',
    has_correspondence_address: false,
    correspondence_neighborhood: '',
    correspondence_street: '',
    correspondence_number: '',
    requester: { name: 'Agente', phone: '21999999999', email: '' },
    ...overrides,
  } as TicketCreateForm
}

const optional = { requesterEmailRequired: false }

describe('getConditionalFieldErrors', () => {
  it('sem toggles e sem e-mail exigido, não há erro', () => {
    expect(getConditionalFieldErrors(form(), optional)).toEqual({})
  })

  it('exige o e-mail do requisitante quando a regra pede', () => {
    expect(
      getConditionalFieldErrors(form(), { requesterEmailRequired: true }),
    ).toEqual({
      requester: {
        email: { type: 'required', message: 'Campo obrigatório' },
      },
    })
  })

  it('apelido na imprensa ligado exige o apelido ou o link', () => {
    expect(
      getConditionalFieldErrors(form({ has_press_alias: true }), optional),
    ).toEqual({
      press_alias: {
        type: 'required',
        message: 'Informe o apelido ou o link da matéria',
      },
    })
    expect(
      getConditionalFieldErrors(
        form({ has_press_alias: true, article_link: 'https://a.b/c' }),
        optional,
      ),
    ).toEqual({})
  })

  it('endereço de correspondência ligado exige bairro, rua e número', () => {
    const required = { type: 'required', message: 'Campo obrigatório' }
    expect(
      getConditionalFieldErrors(
        form({ has_correspondence_address: true, correspondence_street: ' ' }),
        optional,
      ),
    ).toEqual({
      correspondence_neighborhood: required,
      correspondence_street: required,
      correspondence_number: required,
    })
  })
})
