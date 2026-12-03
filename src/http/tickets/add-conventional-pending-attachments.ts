import { serializeTicketFormPayload } from '@/http/tickets/ticket-form-payload'
import { api } from '@/lib/api'

export async function addConventionalPendingAttachments(
  ticketId: string,
  payload: unknown,
  files: File[],
) {
  const form = new FormData()
  form.append('payload', serializeTicketFormPayload(payload))

  for (const f of files) {
    form.append('files', f)
  }

  const response = await api.post(
    `/tickets/${ticketId}/conventional-pending/attachments`,
    form,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
    },
  )
  return response
}
