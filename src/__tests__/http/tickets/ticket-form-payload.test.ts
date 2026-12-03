import { createTicket } from '@/http/tickets/create-ticket'
import {
  serializeTicketFormPayload,
  TICKET_FORM_PAYLOAD_MAX_BYTES,
  TicketPayloadTooLargeError,
} from '@/http/tickets/ticket-form-payload'
import { putTicketRelatorioDemanda } from '@/http/tickets/ticket-relatorio-demanda'
import { api } from '@/lib/api'

jest.mock('@/lib/api', () => ({
  api: {
    post: jest.fn(),
    put: jest.fn(),
  },
  isApiError: jest.fn(() => false),
}))

/** Objeto cujo JSON tem exatamente `size` bytes UTF-8. */
function payloadOfBytes(size: number) {
  const empty = JSON.stringify({ html_content: '' })
  return { html_content: 'a'.repeat(size - empty.length) }
}

describe('serializeTicketFormPayload', () => {
  it('aceita o payload no limite', () => {
    const json = serializeTicketFormPayload(
      payloadOfBytes(TICKET_FORM_PAYLOAD_MAX_BYTES),
    )
    expect(new Blob([json]).size).toBe(TICKET_FORM_PAYLOAD_MAX_BYTES)
  })

  it('recusa um byte acima do limite', () => {
    expect(() =>
      serializeTicketFormPayload(
        payloadOfBytes(TICKET_FORM_PAYLOAD_MAX_BYTES + 1),
      ),
    ).toThrow(TicketPayloadTooLargeError)
  })

  it('conta bytes UTF-8, não caracteres', () => {
    const text = 'é'.repeat(TICKET_FORM_PAYLOAD_MAX_BYTES / 2)
    expect(JSON.stringify({ text }).length).toBeLessThan(
      TICKET_FORM_PAYLOAD_MAX_BYTES,
    )
    expect(() => serializeTicketFormPayload({ text })).toThrow(
      TicketPayloadTooLargeError,
    )
  })
})

describe('envios multipart de chamado', () => {
  beforeEach(() => jest.clearAllMocks())

  it('não envia o relatório de demanda acima do limite', async () => {
    await expect(
      putTicketRelatorioDemanda(
        'ticket-1',
        payloadOfBytes(TICKET_FORM_PAYLOAD_MAX_BYTES + 1),
      ),
    ).rejects.toBeInstanceOf(TicketPayloadTooLargeError)
    expect(api.put).not.toHaveBeenCalled()
  })

  it('não cria o chamado acima do limite', async () => {
    await expect(
      createTicket(payloadOfBytes(TICKET_FORM_PAYLOAD_MAX_BYTES + 1)),
    ).rejects.toBeInstanceOf(TicketPayloadTooLargeError)
    expect(api.post).not.toHaveBeenCalled()
  })
})
