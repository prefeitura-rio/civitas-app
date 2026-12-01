import type { FieldErrors } from 'react-hook-form'

import { getFirstFormError } from '@/utils/form-errors'

const fieldLabels: Record<string, string> = {
  operation_id: 'Demandante',
  ticket_type_id: 'Tipo de demanda',
  nature_id: 'Natureza',
  team_id: 'Equipe',
  requester: 'Requisitante',
  focal_points: 'Ponto focal',
  name: 'Nome',
  phone: 'Telefone',
  email: 'E-mail',
  cpf: 'CPF',
  registration: 'Matrícula',
  addresses: 'Endereço',
  cameras: 'Câmera',
  plates: 'Placa',
  period_start: 'Início do período',
  period_end: 'Fim do período',
  orientation: 'Orientação',
  description: 'Descrição',
  procedure_number: 'Número do procedimento',
  official_letter_number: 'Número do ofício',
  base_date: 'Data-base',
  press_alias: 'Apelido na imprensa',
  article_link: 'Link da matéria',
  correspondence_neighborhood: 'Bairro de correspondência',
  correspondence_street: 'Rua de correspondência',
  correspondence_number: 'Número de correspondência',
  initial_comment: 'Comentário',
}

const serviceLabels: Record<string, string> = {
  plate_search: 'Busca por placa',
  radar_search: 'Busca por radar',
  electronic_fence: 'Cerco eletrônico',
  image_search: 'Busca por imagem',
  correlated_plates: 'Placas correlatas',
  joint_plates: 'Placas conjuntas',
  image_reservation: 'Reserva de imagem',
  image_analysis: 'Análise de imagem',
  other: 'Outros',
  atlas_civitas: 'Atlas Civitas',
}

export function localizeFormErrorMessage(message: string): string {
  return /^required$/i.test(message) ? 'Campo obrigatório' : message
}

function formatFormError({
  path,
  message,
}: {
  path: string[]
  message: string
}): string {
  const parts: string[] = []
  for (const segment of path) {
    if (/^\d+$/.test(segment)) {
      if (parts.length > 0) parts[parts.length - 1] += ` ${Number(segment) + 1}`
      continue
    }
    parts.push(
      serviceLabels[segment] ??
        fieldLabels[segment] ??
        segment.replaceAll('_', ' '),
    )
  }

  const localized = localizeFormErrorMessage(message)
  return parts.length > 0 ? `${parts.join(' — ')}: ${localized}` : localized
}

export function getTicketCreateFormErrorMessage(
  errors: FieldErrors,
): string | undefined {
  const first = getFirstFormError(errors)
  return first && formatFormError(first)
}

export function getTicketCreateServiceItemError(
  errors: FieldErrors,
  service: string,
  index: number,
): { path: string[]; message: string; label: string } | undefined {
  const items = errors[service]
  if (!Array.isArray(items) || !items[index]) return undefined

  const first = getFirstFormError(items[index] as FieldErrors)
  if (!first) return undefined

  return {
    ...first,
    label: formatFormError({
      path: [service, String(index), ...first.path],
      message: first.message,
    }),
  }
}

export function serviceItemErrorLabel(errors: FieldErrors, service: string) {
  return (index: number) =>
    getTicketCreateServiceItemError(errors, service, index)?.label
}
