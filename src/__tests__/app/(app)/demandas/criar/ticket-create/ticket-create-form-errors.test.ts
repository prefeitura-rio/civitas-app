import type { FieldErrors } from 'react-hook-form'

import {
  getTicketCreateFormErrorMessage,
  getTicketCreateServiceItemError,
  serviceItemErrorLabel,
} from '@/app/(app)/demandas/criar/ticket-create/ticket-create-form-errors'

const errors = (value: unknown) => value as FieldErrors

describe('getTicketCreateFormErrorMessage', () => {
  it('sem erro, não devolve mensagem', () => {
    expect(getTicketCreateFormErrorMessage(errors({}))).toBeUndefined()
  })

  it('traduz "Required" e nomeia o campo', () => {
    expect(
      getTicketCreateFormErrorMessage(
        errors({ nature_id: { message: 'Required' } }),
      ),
    ).toBe('Natureza: Campo obrigatório')
  })

  it('numera itens de lista e nomeia o serviço', () => {
    expect(
      getTicketCreateFormErrorMessage(
        errors({
          image_reservation: [
            undefined,
            { cameras: [undefined, { message: 'Câmera inválida' }] },
          ],
        }),
      ),
    ).toBe('Reserva de imagem 2 — Câmera 2: Câmera inválida')
  })

  it('campo sem rótulo usa o nome com espaços', () => {
    expect(
      getTicketCreateFormErrorMessage(
        errors({ some_field: { message: 'Inválido' } }),
      ),
    ).toBe('some field: Inválido')
  })

  it.failing('usa o primeiro erro encontrado', () => {
    expect(
      getTicketCreateFormErrorMessage(
        errors({
          requester: { email: { message: 'Email inválido' } },
          team_id: { message: 'Required' },
        }),
      ),
    ).toBe('Requisitante — E-mail: Email inválido')
  })

  it.failing('usa os nomes que a tela mostra', () => {
    expect(
      getTicketCreateFormErrorMessage(
        errors({ operation_id: { message: 'Required' } }),
      ),
    ).toBe('Demandante: Campo obrigatório')
  })
})

describe('getTicketCreateServiceItemError', () => {
  const serviceErrors = errors({
    image_search: [undefined, { addresses: [{ message: 'Required' }] }],
  })

  it('devolve o caminho, a mensagem e o rótulo do erro do item', () => {
    expect(
      getTicketCreateServiceItemError(serviceErrors, 'image_search', 1),
    ).toEqual({
      path: ['addresses', '0'],
      message: 'Required',
      label: 'Busca por imagem 2 — Endereço 1: Campo obrigatório',
    })
  })

  it.each([
    ['item sem erro', 'image_search', 0],
    ['serviço sem erro', 'plate_search', 0],
    ['índice fora da lista', 'image_search', 5],
  ])('%s não devolve erro', (_, service, index) => {
    expect(
      getTicketCreateServiceItemError(serviceErrors, service, index),
    ).toBeUndefined()
  })
})

describe('serviceItemErrorLabel', () => {
  const serviceErrors = errors({
    image_search: [undefined, { addresses: [{ message: 'Required' }] }],
  })

  it('devolve, por índice, o rótulo do erro do item do serviço', () => {
    const labelAt = serviceItemErrorLabel(serviceErrors, 'image_search')

    expect(labelAt(0)).toBeUndefined()
    expect(labelAt(1)).toBe(
      'Busca por imagem 2 — Endereço 1: Campo obrigatório',
    )
  })
})
