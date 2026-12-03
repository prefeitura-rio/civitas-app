import { TicketPayloadTooLargeError } from '@/http/tickets/ticket-form-payload'
import {
  genericErrorMessage,
  getApiErrorMessage,
  isTicketPayloadTooLargeError,
  ticketPayloadTooLargeMessage,
} from '@/utils/error-handlers'

function apiError(status: number, detail: unknown) {
  return { isAxiosError: true, response: { status, data: { detail } } }
}

describe('isTicketPayloadTooLargeError', () => {
  it.each([
    ['erro local do front', new TicketPayloadTooLargeError(2_000_000)],
    [
      '413 da API com code',
      apiError(413, {
        code: 'ticket_payload_too_large',
        message: 'O conteúdo enviado passou do tamanho máximo permitido.',
        max_bytes: 1048576,
      }),
    ],
  ])('reconhece %s', (_, error) => {
    expect(isTicketPayloadTooLargeError(error)).toBe(true)
    expect(getApiErrorMessage(error)).toBe(ticketPayloadTooLargeMessage)
  })

  it.each([
    ['413 sem o code', apiError(413, 'Request Entity Too Large')],
    ['400 de outro motivo', apiError(400, 'payload deve ser um JSON válido.')],
    [
      '400 do parser de form (acima de 2 MiB)',
      apiError(400, 'Part exceeded maximum size of 2048KB.'),
    ],
    ['422', apiError(422, [{ loc: ['body'] }])],
    ['erro qualquer', new Error('x')],
  ])('ignora %s', (_, error) => {
    expect(isTicketPayloadTooLargeError(error)).toBe(false)
  })

  it('mantém a mensagem da API para os outros erros', () => {
    expect(
      getApiErrorMessage(apiError(400, 'payload deve ser um JSON válido.')),
    ).toBe('payload deve ser um JSON válido.')
    expect(getApiErrorMessage(new Error('x'))).toBe(genericErrorMessage)
  })
})
