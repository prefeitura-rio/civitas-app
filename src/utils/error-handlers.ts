import { TicketPayloadTooLargeError } from '@/http/tickets/ticket-form-payload'
import { isApiError } from '@/lib/api'

function messageFromDetail(detail: unknown): string | null {
  if (typeof detail === 'string') {
    const t = detail.trim()
    return t.length > 0 ? t : null
  }
  if (
    detail &&
    typeof detail === 'object' &&
    'mensagem' in detail &&
    typeof (detail as { mensagem: unknown }).mensagem === 'string'
  ) {
    const t = (detail as { mensagem: string }).mensagem.trim()
    return t.length > 0 ? t : null
  }
  return null
}

export const ticketPayloadTooLargeMessage =
  'O conteúdo passou do tamanho máximo. Envie as imagens como anexo ou reduza o texto.'

/** Payload de chamado acima do teto: recusado no front, 413 da API, ou o 400
 * do parser de form que a API devolvia antes de ter o 413. */
export function isTicketPayloadTooLargeError(error: unknown): boolean {
  if (error instanceof TicketPayloadTooLargeError) return true
  if (!isApiError(error)) return false
  const status = error.response?.status
  const detail = error.response?.data?.detail
  if (status === 413) {
    return (
      typeof detail === 'object' &&
      detail !== null &&
      (detail as { code?: unknown }).code === 'ticket_payload_too_large'
    )
  }
  return (
    status === 400 &&
    typeof detail === 'string' &&
    /exceeded maximum size/i.test(detail)
  )
}

export function getApiErrorMessage(error: unknown): string {
  if (isTicketPayloadTooLargeError(error)) return ticketPayloadTooLargeMessage
  if (!isApiError(error)) return genericErrorMessage
  if (error.response?.status === 500) return genericErrorMessage
  const fromDetail = messageFromDetail(error.response?.data?.detail)
  if (fromDetail) return fromDetail
  return genericErrorMessage
}

export function isGrantError(error: unknown) {
  return (
    isApiError(error) &&
    error.response?.status === 400 &&
    error.response?.data?.error === 'invalid_grant'
  )
}

export function isNotFoundError(error: unknown) {
  return isApiError(error) && error.response?.status === 404
}

export const genericErrorMessage =
  'Um erro inexperado ocorreu. Se o erro persistir, por favor, contate um administrador do sistema.'

export function isValidationError(error: unknown) {
  return isApiError(error) && error.response?.status === 422
}

export function isConflictError(error: unknown) {
  return isApiError(error) && error.response?.status === 409
}
