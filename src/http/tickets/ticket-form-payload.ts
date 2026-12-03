/** Teto do campo `payload` (JSON) dos forms multipart de chamado, em bytes UTF-8.
 * Igual a `TICKET_FORM_PAYLOAD_MAX_BYTES` da API, que responde 413 acima dele. */
export const TICKET_FORM_PAYLOAD_MAX_BYTES = 1024 * 1024

export class TicketPayloadTooLargeError extends Error {
  constructor(readonly sizeBytes: number) {
    super('ticket_payload_too_large')
    this.name = 'TicketPayloadTooLargeError'
  }
}

/** Serializa o `payload` do form e recusa antes de enviar o que a API recusaria. */
export function serializeTicketFormPayload(payload: unknown): string {
  const json = JSON.stringify(payload)
  const sizeBytes = new Blob([json]).size
  if (sizeBytes > TICKET_FORM_PAYLOAD_MAX_BYTES) {
    throw new TicketPayloadTooLargeError(sizeBytes)
  }
  return json
}
