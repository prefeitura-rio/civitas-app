import { api } from '@/lib/api'

import type { TicketDashboardServiceFilter } from './tickets-dashboard-filters'

export type TicketArchiveServiceFilter = TicketDashboardServiceFilter

export type TicketArchiveFilters = {
  search?: string
  participant_id?: string[]
  page?: number
  size?: number
  operation_id?: string[]
  requester?: string[]
  assignee_id?: string[]
  base_date_start?: string
  base_date_end?: string
  entry_date_start?: string
  entry_date_end?: string
  priority?: string[]
  team?: string[]
  services?: TicketArchiveServiceFilter[]
  has_press_alias?: boolean
}

export type TicketArchiveListItem = {
  id: string
  ticket: string
  completed_at?: string | null
  requester_operation: string
  team: string
  teams?: Array<{
    name: string
    people: string[]
  }>
  assignee: string
  services: string[]
  status: string
  sei_filled?: boolean
  /** Present only on decoy listing rows. */
  shadow?: boolean
}

export type TicketArchivePageOut = {
  items: TicketArchiveListItem[]
  total: number
  page: number
  size: number
  pages: number
}

export async function getTicketArchive(filters: TicketArchiveFilters) {
  const response = await api.post<TicketArchivePageOut>('/tickets/archive', {
    search: filters.search?.trim() || undefined,
    participant_id: filters.participant_id,
    page: filters.page ?? 1,
    size: filters.size ?? 20,
    operation_id: filters.operation_id,
    requester: filters.requester,
    assignee_id: filters.assignee_id,
    base_date_start: filters.base_date_start || undefined,
    base_date_end: filters.base_date_end || undefined,
    entry_date_start: filters.entry_date_start || undefined,
    entry_date_end: filters.entry_date_end || undefined,
    priority: filters.priority,
    team: filters.team,
    services: filters.services,
    has_press_alias: filters.has_press_alias,
  })

  return response.data
}
