import type { FieldErrors } from 'react-hook-form'

import type { TicketCreateForm } from './ticket-create-schema'

const REQUIRED = { type: 'required', message: 'Campo obrigatório' } as const

export const COLLECTION_POINT_REQUIRED = {
  type: 'required',
  message: 'Informe pelo menos um equipamento',
} as const

export const hasCollectionPoint = (ids: string[] | null | undefined) =>
  Boolean(ids?.some((id) => id.trim()))

const isBlank = (value: string | null | undefined) => !value?.trim()

export function getConditionalFieldErrors(
  values: TicketCreateForm,
  {
    requesterEmailRequired,
    serviceParamsRequired = false,
  }: { requesterEmailRequired: boolean; serviceParamsRequired?: boolean },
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

  if (serviceParamsRequired) {
    const radarErrors = (values.radar_search ?? []).map((item) => {
      const itemErrors: Record<string, typeof REQUIRED | object> = {}
      if (isBlank(item.period_start)) itemErrors.period_start = REQUIRED
      if (isBlank(item.period_end)) itemErrors.period_end = REQUIRED
      if (!hasCollectionPoint(item.collection_point_ids))
        itemErrors.collection_point_ids = COLLECTION_POINT_REQUIRED
      return Object.keys(itemErrors).length ? itemErrors : undefined
    })
    if (radarErrors.some(Boolean))
      errors.radar_search =
        radarErrors as FieldErrors<TicketCreateForm>['radar_search']
  }

  return errors
}
