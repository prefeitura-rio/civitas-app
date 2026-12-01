import type { FieldErrors } from 'react-hook-form'

import type { TicketCreateForm } from './ticket-create-schema'

const REQUIRED = { type: 'required', message: 'Campo obrigatório' } as const

const isBlank = (value: string | null | undefined) => !value?.trim()

export function getConditionalFieldErrors(
  values: TicketCreateForm,
  { requesterEmailRequired }: { requesterEmailRequired: boolean },
): FieldErrors<TicketCreateForm> {
  const errors: FieldErrors<TicketCreateForm> = {}

  if (requesterEmailRequired && isBlank(values.requester?.email)) {
    errors.requester = { email: REQUIRED }
  }

  if (
    values.has_press_alias &&
    isBlank(values.press_alias) &&
    isBlank(values.article_link)
  ) {
    errors.press_alias = {
      type: 'required',
      message: 'Informe o apelido ou o link da matéria',
    }
  }

  if (values.has_correspondence_address) {
    if (isBlank(values.correspondence_neighborhood))
      errors.correspondence_neighborhood = REQUIRED
    if (isBlank(values.correspondence_street))
      errors.correspondence_street = REQUIRED
    if (isBlank(values.correspondence_number))
      errors.correspondence_number = REQUIRED
  }

  return errors
}
