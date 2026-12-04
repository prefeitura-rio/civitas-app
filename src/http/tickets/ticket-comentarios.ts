import { serializeTicketFormPayload } from '@/http/tickets/ticket-form-payload'
import { api } from '@/lib/api'

export type TicketCommentListItem = {
  id: string
  ticket_id: string
  created_at: string
  author_id?: string | null
  author_name?: string | null
  author_roles: string[]
  body: string
}

export type TicketCommentCreateIn = {
  body: string
}

export async function getTicketComments(ticketId: string) {
  const { data } = await api.get<TicketCommentListItem[]>(
    `/tickets/${encodeURIComponent(ticketId)}/comments`,
  )
  return data
}

export async function postTicketComment(
  ticketId: string,
  payload: TicketCommentCreateIn,
  files: File[] = [],
) {
  const form = new FormData()
  form.append('payload', serializeTicketFormPayload(payload))
  for (const file of files) form.append('files', file)

  const { data } = await api.post<boolean>(
    `/tickets/${encodeURIComponent(ticketId)}/comments`,
    form,
    { headers: { 'Content-Type': 'multipart/form-data' } },
  )
  return data
}
