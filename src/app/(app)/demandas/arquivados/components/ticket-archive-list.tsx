'use client'

import { useQuery } from '@tanstack/react-query'
import { Download, FileText, Filter, Tag } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

import { useDebounce } from '@/components/custom/multiselect-with-search'
import { Tooltip } from '@/components/custom/tooltip'
import { Button } from '@/components/ui/button'
import { Pagination } from '@/components/ui/pagination'
import {
  getTicketArchive,
  type TicketArchiveFilters,
  type TicketArchiveListItem,
} from '@/http/tickets/get-ticket-archive'
import { getApiErrorMessage } from '@/utils/error-handlers'

import { getServiceTagClass } from '../../utils/service-tag-class'
import {
  ArchiveSearchField,
  emptyArchiveFilters,
  TicketArchiveFiltersModal,
  type TicketArchiveFilterState,
} from './ticket-archive-filters'
import styles from './ticket-archive-list.module.css'

function parseServices(rawServices: unknown): string[] {
  if (!Array.isArray(rawServices)) return []
  return rawServices
    .map((service) => {
      if (typeof service === 'string') return service
      if (service && typeof service === 'object') {
        const fromLabel = (service as { label?: unknown }).label
        if (typeof fromLabel === 'string') return fromLabel
        const fromNome = (service as { nome?: unknown }).nome
        if (typeof fromNome === 'string') return fromNome
      }
      return ''
    })
    .filter(Boolean)
}

function parseArchiveTeams(
  rawTeams: unknown,
  fallbackTeam: string,
): NonNullable<TicketArchiveListItem['teams']> {
  if (!Array.isArray(rawTeams)) {
    return fallbackTeam && fallbackTeam !== '-'
      ? [{ name: fallbackTeam, people: [] }]
      : []
  }

  return rawTeams
    .map((team) => {
      if (!team || typeof team !== 'object') return null

      const row = team as { name?: unknown; people?: unknown }
      const name = typeof row.name === 'string' ? row.name.trim() : ''
      const people = Array.isArray(row.people)
        ? row.people
            .map((person) => (typeof person === 'string' ? person.trim() : ''))
            .filter(Boolean)
        : []

      return name ? { name, people } : null
    })
    .filter((team): team is { name: string; people: string[] } => Boolean(team))
}

function pickOptionalDate(row: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = row[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return null
}

function formatArchiveDate(value?: string | null) {
  const raw = value?.trim()
  return raw && raw.length > 0 ? raw : '—'
}

const SEI_PREENCHIDO_TOOLTIP = 'Processo SEI preenchido.'

function parseSeiPreenchido(value: unknown): boolean {
  if (value === true || value === 1) return true
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase()
    return normalized === 'true' || normalized === '1'
  }
  return false
}

function normalizeArchiveItem(item: unknown): TicketArchiveListItem {
  const row = (item as Record<string, unknown>) ?? {}

  const id = String(row.id ?? row.ticket_id ?? '')
  const chamado = String(
    row.ticket ?? row.internal_number ?? row.ticket_number ?? '-',
  )

  const team = String(row.team ?? row.team_name ?? '-')

  return {
    id,
    ticket: chamado,
    completed_at: pickOptionalDate(
      row,
      'completed_at',
      'completed_at',
      'concluded_at',
    ),
    requester_operation: String(
      row.requester_operation ?? row.requester_operation_nome ?? '-',
    ),
    team,
    teams: parseArchiveTeams(row.teams, team),
    assignee: String(row.assignee ?? row.assignee_nome ?? '-'),
    services: parseServices(row.services ?? row.services),
    status: String(row.status ?? row.situacao ?? '-'),
    sei_filled: parseSeiPreenchido(row.sei_filled),
    is_canary: row.is_canary === true,
  }
}

const ARCHIVE_EXPORT_PAGE_SIZE = 100
const ARCHIVE_LIST_STATE_STORAGE_KEY = 'ticket-archive-list-state'
const ARCHIVE_RETURN_STORAGE_KEY = 'ticket-archive-return'

function hasArchiveFilters(filters: TicketArchiveFilterState) {
  return Object.values(filters).some((value) =>
    Array.isArray(value) ? value.length > 0 : Boolean(value),
  )
}

type ArchiveListState = {
  filters: TicketArchiveFilterState
  search: string
  page: number
}

function readArchiveListState(): ArchiveListState {
  const emptyState = { filters: emptyArchiveFilters(), search: '', page: 1 }
  if (typeof window === 'undefined') return emptyState

  try {
    const storedState = window.sessionStorage.getItem(
      ARCHIVE_LIST_STATE_STORAGE_KEY,
    )
    if (storedState) {
      window.sessionStorage.removeItem(ARCHIVE_LIST_STATE_STORAGE_KEY)
      const state = JSON.parse(storedState) as Partial<ArchiveListState>
      return {
        filters: { ...emptyState.filters, ...state.filters },
        search: state.search ?? '',
        page: state.page ?? 1,
      }
    }
  } catch {
    // O retorno para a lista continua disponível sem os filtros salvos.
  }

  return emptyState
}

function saveArchiveListState(state: ArchiveListState) {
  try {
    window.sessionStorage.setItem(
      ARCHIVE_LIST_STATE_STORAGE_KEY,
      JSON.stringify(state),
    )
  } catch {
    // A navegação continua funcionando mesmo se o armazenamento estiver indisponível.
  }
}

function saveArchiveReturn(ticketId: string, state: ArchiveListState) {
  saveArchiveListState(state)
  try {
    window.sessionStorage.setItem(
      ARCHIVE_RETURN_STORAGE_KEY,
      JSON.stringify({ ticketId }),
    )
  } catch {
    // A demanda ainda pode ser aberta normalmente.
  }
}

type TicketArchiveQueryFilters = Omit<TicketArchiveFilters, 'page' | 'size'>

export async function fetchAllTicketArchiveItems(
  filters: TicketArchiveQueryFilters,
): Promise<TicketArchiveListItem[]> {
  const all: TicketArchiveListItem[] = []
  let page = 1
  let total = 0

  for (;;) {
    const res = await getTicketArchive({
      ...filters,
      page,
      size: ARCHIVE_EXPORT_PAGE_SIZE,
    })
    total = res.total
    const rawItems = res.items ?? []
    const batch = rawItems
      .map((item) => normalizeArchiveItem(item))
      .filter((item) => !item.is_canary)
    all.push(...batch)
    if (rawItems.length === 0 || batch.length === 0 || all.length >= total) {
      break
    }
    page += 1
    if (page > 10_000) break
  }

  return all
}

function escapeCsvCell(value: string): string {
  const needsQuotes = /[",\n\r]/.test(value)
  const escaped = value.replace(/"/g, '""')
  return needsQuotes ? `"${escaped}"` : escaped
}

export function buildArchiveCsv(rows: TicketArchiveListItem[]): string {
  const exportRows = rows.filter((item) => !item.is_canary)
  const header = [
    'CHAMADO',
    'DATA CONCLUSÃO',
    'DEMANDANTE',
    'EQUIPE',
    'RESPONSÁVEL',
    'SERVIÇOS',
    'STATUS',
  ]
    .map(escapeCsvCell)
    .join(',')

  const body = exportRows
    .map((item) =>
      [
        item.ticket,
        formatArchiveDate(item.completed_at),
        item.requester_operation,
        (item.teams?.length ? item.teams.map((team) => team.name) : [item.team])
          .filter(Boolean)
          .join('; '),
        item.assignee,
        item.services.join('; '),
        item.status,
      ]
        .map(escapeCsvCell)
        .join(','),
    )
    .join('\r\n')

  return `\uFEFF${header}\r\n${body}`
}

function triggerCsvDownload(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  anchor.click()
  URL.revokeObjectURL(url)
}

export function TicketArchiveList() {
  const initialStateRef = useRef<ArchiveListState | null>(null)
  if (!initialStateRef.current) {
    initialStateRef.current = readArchiveListState()
  }
  const initialState = initialStateRef.current
  const [search, setSearch] = useState(initialState.search)
  const [page, setPage] = useState(initialState.page)
  const [pageSize] = useState(20)
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [appliedFilters, setAppliedFilters] =
    useState<TicketArchiveFilterState>(initialState.filters)
  const hasRestoredFiltersRef = useRef(hasArchiveFilters(initialState.filters))
  const hasShownRestoredFiltersNoticeRef = useRef(false)
  const debouncedSearch = useDebounce(search, 350)

  useEffect(() => {
    if (
      hasRestoredFiltersRef.current &&
      !hasShownRestoredFiltersNoticeRef.current
    ) {
      toast.message('Filtros ativos foram restaurados.')
      hasShownRestoredFiltersNoticeRef.current = true
    }
  }, [])

  const archiveQueryFilters = useMemo<TicketArchiveQueryFilters>(
    () => ({
      search: debouncedSearch.trim() || undefined,
      operation_id: appliedFilters.operation_id.map((item) => item.value),
      requester: appliedFilters.requester.length
        ? appliedFilters.requester.map((item) => item.value)
        : undefined,
      assignee_id: appliedFilters.assignee_id.length
        ? appliedFilters.assignee_id.map((item) => item.value)
        : undefined,
      participant_id: appliedFilters.participant_id.length
        ? appliedFilters.participant_id.map((item) => item.value)
        : undefined,
      base_date_start: appliedFilters.base_date_start || undefined,
      base_date_end: appliedFilters.base_date_end || undefined,
      entry_date_start: appliedFilters.entry_date_start || undefined,
      entry_date_end: appliedFilters.entry_date_end || undefined,
      priority: appliedFilters.priority.map((item) => item.value),
      team: appliedFilters.team.map((item) => item.value),
      services: appliedFilters.services.map(
        (item) => item.value,
      ) as TicketArchiveFilters['services'],
      has_press_alias: appliedFilters.has_press_alias || undefined,
    }),
    [appliedFilters, debouncedSearch],
  )

  const payload = useMemo<TicketArchiveFilters>(
    () => ({
      ...archiveQueryFilters,
      page,
      size: pageSize,
    }),
    [archiveQueryFilters, page, pageSize],
  )

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['tickets-archive', payload],
    queryFn: () => getTicketArchive(payload),
    staleTime: 1000 * 60,
    refetchOnMount: 'always',
  })

  const items = useMemo(
    () => (data?.items ?? []).map((item) => normalizeArchiveItem(item)),
    [data?.items],
  )

  const visibleItems = useMemo(
    () => items.filter((item) => !item.is_canary),
    [items],
  )

  const activeFiltersCount = useMemo(
    () =>
      [
        appliedFilters.operation_id.length,
        appliedFilters.requester.length,
        appliedFilters.assignee_id.length,
        appliedFilters.participant_id.length,
        appliedFilters.priority.length,
        appliedFilters.team.length,
        appliedFilters.services.length,
        appliedFilters.has_press_alias ? 1 : 0,
        appliedFilters.base_date_start ? 1 : 0,
        appliedFilters.base_date_end ? 1 : 0,
        appliedFilters.entry_date_start ? 1 : 0,
        appliedFilters.entry_date_end ? 1 : 0,
      ].reduce((acc, value) => acc + value, 0),
    [appliedFilters],
  )

  const clearFilters = () => {
    setAppliedFilters(emptyArchiveFilters())
    setPage(1)
  }

  const handleExportCsv = useCallback(async () => {
    setIsExporting(true)
    try {
      const rows = await fetchAllTicketArchiveItems(archiveQueryFilters)
      if (rows.length === 0) {
        toast.message('Nenhum chamado para exportar com os filtros atuais.')
        return
      }
      const csv = buildArchiveCsv(rows)
      const dateStamp = new Date().toISOString().slice(0, 10)
      triggerCsvDownload(csv, `arquivo-chamados-${dateStamp}.csv`)
      toast.success(`Exportação concluída (${rows.length} linhas).`)
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    } finally {
      setIsExporting(false)
    }
  }, [archiveQueryFilters])

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1>Arquivo de Chamados</h1>
        <p>Procure abaixo os chamados concluídos e arquivados</p>
      </header>

      <section className={styles.toolbar}>
        <ArchiveSearchField
          search={search}
          onChange={(value) => {
            setSearch(value)
            setPage(1)
          }}
        />

        <div className={styles.toolbarActions}>
          {activeFiltersCount > 0 ? (
            <button
              type="button"
              className={styles.clearFilters}
              onClick={clearFilters}
            >
              Limpar filtro
            </button>
          ) : null}

          <Button
            type="button"
            className={styles.actionButton}
            disabled={isExporting || isLoading}
            onClick={() => {
              handleExportCsv()
            }}
          >
            <Download size={16} />
            {isExporting ? 'Exportando…' : 'Exportar'}
          </Button>

          <Button
            type="button"
            className={styles.actionButton}
            onClick={() => setIsFilterOpen(true)}
          >
            <Filter size={16} />
            Filtrar {activeFiltersCount > 0 ? `(${activeFiltersCount})` : ''}
          </Button>
        </div>
      </section>

      <section className={styles.tableCard}>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>CHAMADO</th>
                <th>DATA CONCLUSÃO</th>
                <th>DEMANDANTE</th>
                <th>EQUIPE</th>
                <th>RESPONSÁVEL</th>
                <th>SERVIÇOS</th>
                <th>STATUS</th>
              </tr>
            </thead>

            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={7} className={styles.emptyRow}>
                    Carregando arquivo...
                  </td>
                </tr>
              ) : (
                <>
                  {visibleItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className={styles.emptyRow}>
                        Nenhum chamado encontrado.
                      </td>
                    </tr>
                  ) : null}
                  {items.map((item) => {
                    const isCanary = Boolean(item.is_canary)
                    const previewServices = item.services.slice(0, 2)
                    const extraCount = Math.max(
                      item.services.length - previewServices.length,
                      0,
                    )
                    const archiveTeams = item.teams ?? [
                      { name: item.team, people: [] },
                    ]
                    const previewTeams = archiveTeams.slice(0, 2)
                    const extraTeams = archiveTeams.slice(2)

                    return (
                      <tr
                        key={`${item.id}-${item.ticket}`}
                        style={isCanary ? { display: 'none' } : undefined}
                        aria-hidden={isCanary ? true : undefined}
                      >
                        <td>
                          <div className={styles.chamadoCell}>
                            <Link
                              href={
                                item.id
                                  ? `/demandas/${encodeURIComponent(item.id)}`
                                  : '#'
                              }
                              className={styles.chamadoLink}
                              prefetch={isCanary ? false : undefined}
                              tabIndex={isCanary ? -1 : undefined}
                              onClick={() => {
                                if (!item.id || isCanary) return
                                saveArchiveReturn(item.id, {
                                  filters: appliedFilters,
                                  search,
                                  page,
                                })
                              }}
                            >
                              {item.ticket}
                            </Link>
                            {item.sei_filled ? (
                              <Tooltip asChild text={SEI_PREENCHIDO_TOOLTIP}>
                                <span
                                  className={styles.seiTooltipTrigger}
                                  aria-label={SEI_PREENCHIDO_TOOLTIP}
                                >
                                  <FileText
                                    className={styles.seiIcon}
                                    size={14}
                                    aria-hidden
                                  />
                                </span>
                              </Tooltip>
                            ) : null}
                          </div>
                        </td>
                        <td>{formatArchiveDate(item.completed_at)}</td>
                        <td>{item.requester_operation}</td>
                        <td>
                          {archiveTeams.length > 0 ? (
                            <div className={styles.teamsCell}>
                              {previewTeams.map((team, index) => (
                                <Tooltip
                                  key={`${item.id}-team-${team.name}-${index}`}
                                  asChild
                                  side="bottom"
                                  className={styles.teamTooltipSurface}
                                  render={
                                    <div className={styles.teamTooltipDetails}>
                                      {team.people.map((person) => (
                                        <span
                                          key={`${item.id}-${team.name}-${person}`}
                                          className={styles.participantName}
                                        >
                                          {person}
                                        </span>
                                      ))}
                                    </div>
                                  }
                                >
                                  <span className={styles.teamTag}>
                                    {team.name}
                                  </span>
                                </Tooltip>
                              ))}
                              {extraTeams.length > 0 ? (
                                <Tooltip
                                  asChild
                                  side="bottom"
                                  className={styles.teamTooltipSurface}
                                  render={
                                    <div className={styles.teamTooltipDetails}>
                                      {extraTeams.map((team, index) => (
                                        <div
                                          key={`${item.id}-extra-team-${team.name}-${index}`}
                                          className={styles.extraTeamDetails}
                                        >
                                          <span
                                            className={styles.extraTeamName}
                                          >
                                            {team.name}
                                          </span>
                                          {team.people.map((person) => (
                                            <span
                                              key={`${item.id}-${team.name}-${person}`}
                                              className={styles.participantName}
                                            >
                                              {person}
                                            </span>
                                          ))}
                                        </div>
                                      ))}
                                    </div>
                                  }
                                >
                                  <span className={styles.extraTag}>
                                    +{extraTeams.length}
                                  </span>
                                </Tooltip>
                              ) : null}
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>{item.assignee}</td>
                        <td>
                          <div className={styles.servicesCell}>
                            {previewServices.map((service, index) => (
                              <span
                                key={`${item.id}-${service}-${index}`}
                                className={`${styles.serviceTag} ${getServiceTagClass(service)}`}
                              >
                                <Tag
                                  className={styles.serviceTagIcon}
                                  strokeWidth={2}
                                />
                                <span>{service}</span>
                              </span>
                            ))}

                            {extraCount > 0 ? (
                              <div className={styles.extraTagWrapper}>
                                <span className={styles.extraTag}>
                                  +{extraCount}
                                </span>

                                <div className={styles.extraTooltip}>
                                  <div className={styles.extraTooltipContent}>
                                    {item.services
                                      .slice(2)
                                      .map((service, index) => (
                                        <span
                                          key={`${item.id}-extra-${service}-${index}`}
                                          className={`${styles.serviceTag} ${getServiceTagClass(service)}`}
                                        >
                                          <Tag
                                            className={styles.serviceTagIcon}
                                            strokeWidth={2}
                                          />
                                          {service}
                                        </span>
                                      ))}
                                  </div>
                                </div>
                              </div>
                            ) : null}
                          </div>
                        </td>
                        <td>
                          <span className={styles.statusBadge}>
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </>
              )}
            </tbody>
          </table>
        </div>

        <div className={styles.paginationWrap}>
          <Pagination
            page={data?.page ?? page}
            total={data?.total ?? 0}
            size={data?.size ?? pageSize}
            onPageChange={async (nextPage) => setPage(nextPage)}
          />
        </div>
      </section>

      {isFetching && !isLoading ? (
        <p className={styles.fetchingText}>Atualizando dados...</p>
      ) : null}

      <TicketArchiveFiltersModal
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        filters={appliedFilters}
        onApply={(filters) => {
          setAppliedFilters(filters)
          setPage(1)
        }}
      />
    </div>
  )
}
