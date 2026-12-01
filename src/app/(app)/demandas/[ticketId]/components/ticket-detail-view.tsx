'use client'

import { useMutation, useQuery } from '@tanstack/react-query'
import { Check, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { toast } from 'sonner'

import { Tooltip } from '@/components/custom/tooltip'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import {
  getTeamMembersByRole,
  type TeamMemberUserOut,
} from '@/http/teams/get-team-members-by-role'
import {
  getTeamsByRole,
  type TeamIdNameOut,
} from '@/http/teams/get-teams-by-role'
import {
  applyTicketWorkflowAction,
  type ApplyTicketWorkflowActionOut,
} from '@/http/tickets/apply-ticket-workflow-action'
import { fetchTicketAttachmentBlob } from '@/http/tickets/download-ticket-attachment'
import { getTicketAllowedActions } from '@/http/tickets/get-ticket-allowed-actions'
import { getTicketCabecalho } from '@/http/tickets/get-ticket-cabecalho'
import { getTicketNotificationEmails } from '@/http/tickets/get-ticket-notification-emails'
import {
  defaultTicketRelatorioCompletoTopics,
  getTicketRelatorioCompleto,
  type TicketRelatorioCompletoTopics,
} from '@/http/tickets/get-ticket-relatorio-completo'
import { type TicketReassignPriority } from '@/http/tickets/reassign-ticket'
import { resendTicketResponseLinks } from '@/http/tickets/resend-ticket-response-links'
import { getTicketAttachments } from '@/http/tickets/ticket-attachments'
import { cn } from '@/lib/utils'
import { getApiErrorMessage, isNotFoundError } from '@/utils/error-handlers'
import { isPreliminarySurveyTypeName } from '@/utils/ticket-types'

import {
  releaseTicketUnsavedBackTrap,
  useTicketUnsavedGuard,
} from '../hooks/use-ticket-unsaved-guard'
import {
  isTicketDetailUnsavedGuardTab,
  shouldShowTicketRespostaTab,
  TICKET_DETAIL_BASE_TABS,
  TICKET_RESPOSTA_TAB,
  type TicketDetailTabId,
} from '../ticket-detail.constants'
import styles from '../ticket-detail.module.css'
import { TicketAssigneesLabel } from './ticket-assignees-label'
import { TicketDetailTabChamado } from './ticket-detail-tab-chamado'
import { TicketDetailTabDocumentos } from './ticket-detail-tab-documentos'
import type {
  TicketDetailPendingNavigation,
  TicketDetailTabHandle,
} from './ticket-detail-tab-handle'
import { TicketDetailTabHistorico } from './ticket-detail-tab-historico'
import { TicketDetailTabParecerInterno } from './ticket-detail-tab-parecer-interno'
import { TicketDetailTabRelatorioDemanda } from './ticket-detail-tab-relatorio-demanda'
import { TicketDetailTabResposta } from './ticket-detail-tab-resposta'
import { TicketDetailTabServicos } from './ticket-detail-tab-servicos'
import { TicketDetailTabSolicitante } from './ticket-detail-tab-solicitante'
import { TicketDetailUnsavedDialog } from './ticket-detail-unsaved-dialog'

function normalizePriority(priority?: string | null) {
  if (!priority) return '—'
  const value = priority.trim().toUpperCase()
  if (value === 'URGENTE') return 'Urgente'
  if (value === 'ALTA') return 'Alta'
  if (value === 'ROTINA') return 'Rotina'
  return priority.trim()
}

function formatDateBR(value?: string | null) {
  if (value == null || value === '') return '—'
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-')
    return `${d}/${m}/${y}`
  }
  const dt = new Date(value)
  if (Number.isNaN(dt.getTime())) return '—'
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt)
}

function displayText(value?: string | null) {
  if (value == null) return '—'
  const t = value.trim()
  return t.length ? t : '—'
}

function formatStatusText(value?: string | null) {
  const status = displayText(value)
  if (status === '—') return status
  return status.replaceAll('_', ' ')
}

function formatReassignPriorityLabel(priority: TicketReassignPriority) {
  if (priority === 'URGENTE') return 'Urgente'
  if (priority === 'ALTA') return 'Alta'
  return 'Rotina'
}

function cabecalhoPrioridadeToReassign(
  priority?: string | null,
): TicketReassignPriority | null {
  if (!priority?.trim()) return null
  const v = priority.trim().toUpperCase()
  if (v === 'URGENTE') return 'URGENTE'
  if (v === 'ALTA') return 'ALTA'
  if (v === 'ROTINA') return 'ROTINA'
  return null
}

type RelatorioCompletoTopicKey = keyof TicketRelatorioCompletoTopics

const RELATORIO_COMPLETO_TOPIC_ITEMS: {
  key: RelatorioCompletoTopicKey
  title: string
}[] = [
  { key: 't1', title: 'Solicitação Original' },
  { key: 't2', title: 'Registro do Chamado no Sistema' },
  { key: 't3', title: 'Relatório Técnico de Atendimento' },
  { key: 't4', title: 'Documentos do Serviço' },
  { key: 't5', title: 'Parecer Interno' },
  { key: 't6', title: 'Relatório da Demanda' },
  { key: 't7', title: 'Histórico de Movimentações' },
  { key: 't8', title: 'Resposta' },
  { key: 't9', title: 'Conclusão Administrativa' },
  { key: 't10', title: 'Documentos Recepcionados' },
]

type Props = {
  ticketId: string
}

type TicketWorkflowConfirmableAction =
  | 'FINALIZAR_SEM_ENCAMINHAR'
  | 'ENVIAR_EMAIL'
  | 'BLOQUEAR'
  | 'DESBLOQUEAR'
  | 'ENVIAR_PARA_REVISAO'
  | 'REABRIR_DEMANDA'
  | 'REENVIAR_LINKS_RESPOSTA'

const RESPONSE_LINK_RESEND_MAX_AGE_DAYS = 180
const RESPONSE_LINK_RESEND_EXPIRATION_MESSAGE =
  'O reenvio de links só é permitido até 180 dias após a abertura da demanda.'
const ARCHIVE_RETURN_STORAGE_KEY = 'ticket-archive-return'

function hasResponseLinkResendExpired(createdAt?: string | null) {
  const openedAt = Date.parse(createdAt ?? '')
  if (Number.isNaN(openedAt)) return false

  return (
    Date.now() >
    openedAt + RESPONSE_LINK_RESEND_MAX_AGE_DAYS * 24 * 60 * 60 * 1000
  )
}

function consumeArchiveReturn(ticketId: string) {
  if (typeof window === 'undefined') return null

  try {
    const storedReturn = window.sessionStorage.getItem(
      ARCHIVE_RETURN_STORAGE_KEY,
    )
    if (!storedReturn) return null

    const { ticketId: storedTicketId } = JSON.parse(storedReturn) as {
      ticketId?: unknown
    }
    window.sessionStorage.removeItem(ARCHIVE_RETURN_STORAGE_KEY)
    return storedTicketId === ticketId ? '/demandas/arquivados' : null
  } catch {
    return null
  }
}

export function TicketDetailView({ ticketId }: Props) {
  const router = useRouter()
  const [archiveReturnHref] = useState(() => consumeArchiveReturn(ticketId))
  const backHref = archiveReturnHref ?? '/demandas'
  const [activeTab, setActiveTab] = useState<TicketDetailTabId>('solicitante')
  const [oficioOpen, setOficioOpen] = useState(false)
  const [oficioAttachmentIndex, setOficioAttachmentIndex] = useState(0)
  const [oficioPreviewUrl, setOficioPreviewUrl] = useState<string | null>(null)
  const [relatorioTopicsModalOpen, setRelatorioTopicsModalOpen] =
    useState(false)
  const [relatorioTopicsDraft, setRelatorioTopicsDraft] =
    useState<TicketRelatorioCompletoTopics>(() =>
      defaultTicketRelatorioCompletoTopics(),
    )
  const [relatorioFetchTopics, setRelatorioFetchTopics] =
    useState<TicketRelatorioCompletoTopics>(() =>
      defaultTicketRelatorioCompletoTopics(),
    )
  const [relatorioRequestId, setRelatorioRequestId] = useState(0)
  const [relatorioOpen, setRelatorioOpen] = useState(false)
  const [relatorioPreviewUrl, setRelatorioPreviewUrl] = useState<string | null>(
    null,
  )
  const [finalizeOpen, setFinalizeOpen] = useState(false)
  const [finalizeComment, setFinalizeComment] = useState('')
  const [workflowCommentAction, setWorkflowCommentAction] =
    useState<TicketWorkflowConfirmableAction | null>(null)
  const [workflowComment, setWorkflowComment] = useState('')
  const [reassignOpen, setReassignOpen] = useState(false)
  const [selectedTeamId, setSelectedTeamId] = useState('')
  const [selectedResponsibleIds, setSelectedResponsibleIds] = useState<
    string[]
  >([])
  const [selectedPriority, setSelectedPriority] =
    useState<TicketReassignPriority | null>(null)
  const [reassignComment, setReassignComment] = useState('')
  const [responsiblePopoverOpen, setResponsiblePopoverOpen] = useState(false)
  const reassignDialogEnteredRef = useRef(false)
  const [unsavedDialogOpen, setUnsavedDialogOpen] = useState(false)
  const [guardActionPending, setGuardActionPending] = useState(false)
  const [pendingNavigation, setPendingNavigation] =
    useState<TicketDetailPendingNavigation | null>(null)

  const solicitanteRef = useRef<TicketDetailTabHandle>(null)
  const chamadoRef = useRef<TicketDetailTabHandle>(null)
  const servicosRef = useRef<TicketDetailTabHandle>(null)
  const parecerRef = useRef<TicketDetailTabHandle>(null)
  const relatorioRef = useRef<TicketDetailTabHandle>(null)

  const tabHandleRefs = useMemo(
    (): Partial<
      Record<TicketDetailTabId, RefObject<TicketDetailTabHandle | null>>
    > => ({
      solicitante: solicitanteRef,
      chamado: chamadoRef,
      services: servicosRef,
      parecer_interno: parecerRef,
      relatorio_demanda: relatorioRef,
    }),
    [],
  )

  const query = useQuery({
    queryKey: ['ticket', ticketId, 'cabecalho'],
    queryFn: () => getTicketCabecalho(ticketId),
  })

  const cab = query.data
  const allowedActionsQuery = useQuery({
    queryKey: ['ticket', ticketId, 'allowed-actions'],
    queryFn: () => getTicketAllowedActions(ticketId),
    retry: false,
  })

  const showRespostaTab = shouldShowTicketRespostaTab(
    allowedActionsQuery.data?.state_id,
    cab?.status,
  )
  const visibleTabs = useMemo(() => {
    if (!showRespostaTab) return TICKET_DETAIL_BASE_TABS
    const idx = TICKET_DETAIL_BASE_TABS.findIndex(
      (tab) => tab.id === 'historico',
    )
    if (idx < 0) return TICKET_DETAIL_BASE_TABS
    return [
      ...TICKET_DETAIL_BASE_TABS.slice(0, idx),
      TICKET_RESPOSTA_TAB,
      ...TICKET_DETAIL_BASE_TABS.slice(idx),
    ]
  }, [showRespostaTab])

  const getActiveTabHandle = useCallback((): TicketDetailTabHandle | null => {
    if (!isTicketDetailUnsavedGuardTab(activeTab)) return null
    return tabHandleRefs[activeTab]?.current ?? null
  }, [activeTab, tabHandleRefs])

  const isActiveTabDirty = useCallback(() => {
    const handle = getActiveTabHandle()
    return handle?.isDirty() ?? false
  }, [getActiveTabHandle])

  const proceedNavigation = useCallback(
    (target: TicketDetailPendingNavigation) => {
      if (target.type === 'tab') {
        setActiveTab(target.tabId)
        return
      }
      if (target.type === 'route') {
        router.push(target.href)
        return
      }
      releaseTicketUnsavedBackTrap()
      router.back()
    },
    [router],
  )

  const openUnsavedDialog = useCallback(
    (target: TicketDetailPendingNavigation) => {
      setPendingNavigation(target)
      setUnsavedDialogOpen(true)
    },
    [],
  )

  const requestTabChange = useCallback(
    (nextTab: TicketDetailTabId) => {
      if (nextTab === activeTab) return
      const handle = getActiveTabHandle()
      if (handle?.isDirty()) {
        openUnsavedDialog({ type: 'tab', tabId: nextTab })
        return
      }
      setActiveTab(nextTab)
    },
    [activeTab, getActiveTabHandle, openUnsavedDialog],
  )

  const requestRouteNavigation = useCallback(
    (href: string) => {
      const handle = getActiveTabHandle()
      if (handle?.isDirty()) {
        openUnsavedDialog({ type: 'route', href })
        return
      }
      router.push(href)
    },
    [getActiveTabHandle, openUnsavedDialog, router],
  )

  const closeUnsavedDialog = useCallback(() => {
    setUnsavedDialogOpen(false)
    setPendingNavigation(null)
  }, [])

  const handleUnsavedDiscard = useCallback(() => {
    const target = pendingNavigation
    if (!target) {
      closeUnsavedDialog()
      return
    }
    getActiveTabHandle()?.discard()
    closeUnsavedDialog()
    proceedNavigation(target)
  }, [
    closeUnsavedDialog,
    getActiveTabHandle,
    pendingNavigation,
    proceedNavigation,
  ])

  const handleUnsavedSave = useCallback(async () => {
    const target = pendingNavigation
    const handle = getActiveTabHandle()
    if (!target || !handle) return

    setGuardActionPending(true)
    try {
      const saved = await handle.save()
      if (!saved) return
      closeUnsavedDialog()
      proceedNavigation(target)
    } finally {
      setGuardActionPending(false)
    }
  }, [
    closeUnsavedDialog,
    getActiveTabHandle,
    pendingNavigation,
    proceedNavigation,
  ])

  useTicketUnsavedGuard({
    enabled: Boolean(cab),
    isDirty: isActiveTabDirty,
    isDirtyNow: isActiveTabDirty(),
    onNavigateAttempt: openUnsavedDialog,
    dialogOpen: unsavedDialogOpen,
  })

  const allowedActionIds = allowedActionsQuery.data?.allowed_action_ids ?? []
  const canFinalizeTicket = allowedActionIds.includes('FINALIZAR_CHAMADO')
  const canReassignTicket = allowedActionIds.includes('REATRIBUIR_CHAMADO')
  const canSendEmail = allowedActionIds.includes('ENVIAR_EMAIL')
  const canSendToReview = allowedActionIds.includes('ENVIAR_PARA_REVISAO')
  const canBlockTicket = allowedActionIds.includes('BLOQUEAR')
  const canUnblockTicket = allowedActionIds.includes('DESBLOQUEAR')
  const canFinalizeWithoutForwarding = allowedActionIds.includes(
    'FINALIZAR_SEM_ENCAMINHAR',
  )
  const canReopenDemand = allowedActionIds.includes('REABRIR_DEMANDA')
  const isResponseLinkResendExpired = hasResponseLinkResendExpired(
    cab?.created_at,
  )

  const teamsByRoleQuery = useQuery({
    queryKey: ['teams', 'by-role'],
    queryFn: getTeamsByRole,
    enabled: reassignOpen,
    retry: false,
  })

  const teamMembersByRoleQuery = useQuery({
    queryKey: ['teams', 'members', 'by-role', selectedTeamId || '__none__'],
    queryFn: () =>
      getTeamMembersByRole(
        selectedTeamId ? { team_id: selectedTeamId } : undefined,
      ),
    enabled: reassignOpen && selectedTeamId.length > 0,
    retry: false,
  })

  const notificationEmailsQuery = useQuery({
    queryKey: ['ticket', ticketId, 'notification-emails'],
    queryFn: () => getTicketNotificationEmails(ticketId),
    enabled:
      workflowCommentAction === 'ENVIAR_EMAIL' ||
      workflowCommentAction === 'REENVIAR_LINKS_RESPOSTA',
    retry: false,
  })

  const finalizeMutation = useMutation({
    mutationFn: (comment: string) =>
      applyTicketWorkflowAction(ticketId, 'FINALIZAR_CHAMADO', {
        comment,
      }),
    onSuccess: () => {
      toast.success('Demanda finalizada e enviada para revisão.')
      setFinalizeOpen(false)
      setFinalizeComment('')
      setTimeout(() => {
        router.push('/demandas')
      }, 1500)
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error))
    },
  })

  const reassignMutation = useMutation({
    mutationFn: () =>
      applyTicketWorkflowAction(ticketId, 'REATRIBUIR_CHAMADO', {
        comment: reassignComment.trim(),
        reassignment: {
          team_id: selectedTeamId,
          assignee_ids: selectedResponsibleIds,
          priority: selectedPriority,
          comment: reassignComment.trim(),
        },
      }),
    onSuccess: () => {
      toast.success('Demanda reatribuída com sucesso.')
      setReassignOpen(false)
      setReassignComment('')
      setTimeout(() => {
        router.push('/demandas')
      }, 1500)
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error))
    },
  })

  const workflowActionMutation = useMutation({
    mutationFn: ({
      actionId,
      comment,
    }: {
      actionId: string
      comment?: string | null
    }) =>
      applyTicketWorkflowAction(ticketId, actionId, {
        comment: comment ?? null,
      }),
    onSuccess: (
      _response: ApplyTicketWorkflowActionOut,
      variables: { actionId: string; comment?: string | null },
    ) => {
      if (variables.actionId === 'ENVIAR_EMAIL') {
        toast.success('E-mail enviado com sucesso.')
      } else if (variables.actionId === 'ENVIAR_PARA_REVISAO') {
        toast.success('Demanda enviada para revisão com sucesso.')
      } else if (variables.actionId === 'BLOQUEAR') {
        toast.success('Demanda bloqueada com sucesso.')
      } else if (variables.actionId === 'DESBLOQUEAR') {
        toast.success('Demanda desbloqueada com sucesso.')
      } else if (variables.actionId === 'FINALIZAR_SEM_ENCAMINHAR') {
        toast.success('Demanda finalizada sem encaminhamento.')
      } else if (variables.actionId === 'REABRIR_DEMANDA') {
        toast.success('Demanda reaberta com sucesso.')
      } else {
        toast.success('Ação aplicada com sucesso.')
      }
      setWorkflowCommentAction(null)
      setWorkflowComment('')
      setTimeout(() => {
        router.push('/demandas')
      }, 1500)
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error))
    },
  })

  const resendResponseLinksMutation = useMutation({
    mutationFn: () => resendTicketResponseLinks(ticketId),
    onSuccess: () => {
      toast.success('E-mail de resposta reenviado com links atualizados.')
      setWorkflowCommentAction(null)
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error))
    },
  })

  const oficioAttachmentsQuery = useQuery({
    queryKey: ['ticket-attachments', ticketId],
    queryFn: () => getTicketAttachments(ticketId),
    enabled: oficioOpen,
    retry: false,
  })

  const oficioAnexos = oficioAttachmentsQuery.data ?? []
  const oficioCurrentAttachment = oficioAnexos[oficioAttachmentIndex] ?? null

  const oficioBlobQuery = useQuery({
    queryKey: [
      'ticket',
      ticketId,
      'attachment-preview',
      oficioCurrentAttachment?.id,
    ],
    queryFn: () =>
      fetchTicketAttachmentBlob(ticketId, oficioCurrentAttachment!.id),
    enabled:
      oficioOpen &&
      Boolean(oficioCurrentAttachment?.id) &&
      oficioAnexos.length > 0,
    retry: false,
  })

  useEffect(() => {
    if (!oficioOpen || oficioAnexos.length === 0) return
    setOficioAttachmentIndex((i) => Math.min(i, oficioAnexos.length - 1))
  }, [oficioOpen, oficioAnexos.length])

  useEffect(() => {
    let created: string | null = null

    if (oficioOpen && oficioBlobQuery.data) {
      const { blob, contentType } = oficioBlobQuery.data
      const typed =
        blob.type && blob.type.length > 0
          ? blob
          : new Blob([blob], { type: contentType })
      created = URL.createObjectURL(typed)
    }

    setOficioPreviewUrl(created)

    return () => {
      if (created) URL.revokeObjectURL(created)
    }
  }, [oficioOpen, oficioBlobQuery.data])

  const relatorioQuery = useQuery({
    queryKey: [
      'ticket',
      ticketId,
      'relatorio-completo',
      relatorioFetchTopics,
      relatorioRequestId,
    ],
    queryFn: () => getTicketRelatorioCompleto(ticketId, relatorioFetchTopics),
    enabled: relatorioOpen,
    retry: false,
  })

  useEffect(() => {
    if (!relatorioTopicsModalOpen) return
    setRelatorioTopicsDraft(defaultTicketRelatorioCompletoTopics())
  }, [relatorioTopicsModalOpen])

  useEffect(() => {
    let created: string | null = null

    if (relatorioOpen && relatorioQuery.data) {
      const { blob, contentType } = relatorioQuery.data
      const typed =
        blob.type && blob.type.length > 0
          ? blob
          : new Blob([blob], { type: contentType })
      created = URL.createObjectURL(typed)
    }

    setRelatorioPreviewUrl(created)

    return () => {
      if (created) URL.revokeObjectURL(created)
    }
  }, [relatorioOpen, relatorioQuery.data])

  useEffect(() => {
    if (!reassignOpen) {
      reassignDialogEnteredRef.current = false
      return
    }

    const firstOpenPaint = !reassignDialogEnteredRef.current
    reassignDialogEnteredRef.current = true

    if (firstOpenPaint) {
      setSelectedTeamId('')
      setSelectedResponsibleIds([])
      setReassignComment('')
      setResponsiblePopoverOpen(false)
    }

    setSelectedPriority(cabecalhoPrioridadeToReassign(cab?.priority))
  }, [reassignOpen, cab?.priority])

  useEffect(() => {
    if (!reassignOpen || selectedTeamId || teamsByRoleQuery.isLoading) return
    const teams = teamsByRoleQuery.data ?? []
    if (teams.length === 1 && teams[0]) {
      setSelectedTeamId(teams[0].id)
    }
  }, [
    reassignOpen,
    selectedTeamId,
    teamsByRoleQuery.data,
    teamsByRoleQuery.isLoading,
  ])

  useEffect(() => {
    setSelectedResponsibleIds([])
  }, [selectedTeamId])

  useEffect(() => {
    if (showRespostaTab || activeTab !== 'resposta') return
    requestTabChange('solicitante')
  }, [showRespostaTab, activeTab, requestTabChange])

  const selectedResponsibleLabels = (teamMembersByRoleQuery.data ?? [])
    .filter((member: TeamMemberUserOut) =>
      selectedResponsibleIds.includes(member.user_id),
    )
    .map((member: TeamMemberUserOut) =>
      member.role ? `${member.user_name} (${member.role})` : member.user_name,
    )

  const isWorkflowEmailAction = workflowCommentAction === 'ENVIAR_EMAIL'
  const isResendResponseLinksAction =
    workflowCommentAction === 'REENVIAR_LINKS_RESPOSTA'
  const isEmailRecipientAction =
    isWorkflowEmailAction || isResendResponseLinksAction
  const isConfirmDialogPending =
    workflowActionMutation.isPending || resendResponseLinksMutation.isPending

  const canSubmitReassignment =
    selectedTeamId.length > 0 &&
    selectedResponsibleIds.length > 0 &&
    reassignComment.trim().length > 0 &&
    !reassignMutation.isPending

  if (query.isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.inner}>
          <p className={styles.loading}>Carregando demanda…</p>
        </div>
      </div>
    )
  }

  if (query.isError || !cab) {
    return (
      <div className={styles.page}>
        <div className={styles.inner}>
          <p className={styles.error}>
            Não foi possível carregar esta demanda. Tente novamente mais tarde.
          </p>
          <Link href={backHref} className={styles.backLink} aria-label="Voltar">
            <ChevronLeft size={18} />
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <div className={styles.topBlock}>
          <div className={styles.headerBar}>
            <div className={styles.titleRow}>
              <button
                type="button"
                className={styles.backLink}
                aria-label="Voltar para lista de demandas"
                onClick={() => requestRouteNavigation(backHref)}
              >
                <ChevronLeft size={18} />
              </button>
              <p className={styles.title} role="heading" aria-level={1}>
                {`Demanda #${cab.internal_number} - ${displayText(cab.ticket_type_name)}`}
              </p>
            </div>
            <span className={styles.statusBadge}>
              {formatStatusText(cab.status).toLocaleUpperCase('pt-BR')}
            </span>
          </div>

          <div className={styles.metaGrid}>
            <div className={styles.metaRow}>
              <div className={styles.metaCell}>
                <span className={styles.metaLabel}>Prioridade:</span>
                <span className={styles.metaValue}>
                  {normalizePriority(cab.priority)}
                </span>
              </div>
              <div className={styles.metaCell}>
                <span className={styles.metaLabel}>Equipe:</span>
                <span className={styles.metaValue}>
                  {displayText(cab.team)}
                </span>
              </div>
              <div className={styles.metaCell}>
                <span className={styles.metaLabel}>Responsável:</span>
                <span className={styles.metaValue}>
                  <TicketAssigneesLabel assignees={cab.assignees} />
                </span>
              </div>
            </div>
            <div className={styles.metaRow}>
              <div className={styles.metaCell}>
                <span className={styles.metaLabel}>Data Base:</span>
                <span className={styles.metaValue}>
                  {formatDateBR(cab.base_date)}
                </span>
              </div>
              <div className={styles.metaCell}>
                <span className={styles.metaLabel}>Data da Entrada:</span>
                <span className={styles.metaValue}>
                  {formatDateBR(cab.created_at)}
                </span>
              </div>
              <div className={styles.metaCell}>
                <span className={styles.metaLabel}>
                  Tempo da demanda em aberto:
                </span>
                <span className={styles.metaValue}>
                  {displayText(cab.open_duration)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.actionsRow}>
          <button
            type="button"
            className={`${styles.actionSlot} ${styles.actionTertiary}`}
            onClick={() => {
              setOficioAttachmentIndex(0)
              setOficioOpen(true)
            }}
          >
            Visualizar Documentos
          </button>
          <button
            type="button"
            className={`${styles.actionSlot} ${styles.actionTertiary}`}
            onClick={() => setRelatorioTopicsModalOpen(true)}
          >
            Gerar Relatório
          </button>
          {canFinalizeTicket ? (
            <button
              type="button"
              className={`${styles.actionSlot} ${styles.actionSecondary}`}
              onClick={() => setFinalizeOpen(true)}
              disabled={finalizeMutation.isPending}
            >
              {finalizeMutation.isPending
                ? 'Finalizando…'
                : 'Finalizar Demanda'}
            </button>
          ) : null}
          {canFinalizeWithoutForwarding ? (
            <button
              type="button"
              className={`${styles.actionSlot} ${styles.actionSecondary}`}
              onClick={() =>
                setWorkflowCommentAction('FINALIZAR_SEM_ENCAMINHAR')
              }
              disabled={workflowActionMutation.isPending}
            >
              {workflowActionMutation.isPending
                ? 'Aplicando ação…'
                : 'Finalizar sem Encaminhar'}
            </button>
          ) : null}
          {canSendToReview ? (
            <button
              type="button"
              className={`${styles.actionSlot} ${styles.actionSecondary}`}
              onClick={() => setWorkflowCommentAction('ENVIAR_PARA_REVISAO')}
              disabled={workflowActionMutation.isPending}
            >
              {workflowActionMutation.isPending
                ? 'Aplicando ação…'
                : 'Enviar para Revisão'}
            </button>
          ) : null}
          {canBlockTicket ? (
            <button
              type="button"
              className={`${styles.actionSlot} ${styles.actionSecondary}`}
              onClick={() => setWorkflowCommentAction('BLOQUEAR')}
              disabled={workflowActionMutation.isPending}
            >
              {workflowActionMutation.isPending
                ? 'Aplicando ação…'
                : 'Bloquear'}
            </button>
          ) : null}
          {canUnblockTicket ? (
            <button
              type="button"
              className={`${styles.actionSlot} ${styles.actionSecondary}`}
              onClick={() => setWorkflowCommentAction('DESBLOQUEAR')}
              disabled={workflowActionMutation.isPending}
            >
              {workflowActionMutation.isPending
                ? 'Aplicando ação…'
                : 'Desbloquear'}
            </button>
          ) : null}
          {canReopenDemand ? (
            <>
              <button
                type="button"
                className={`${styles.actionSlot} ${styles.actionSecondary}`}
                onClick={() => setWorkflowCommentAction('REABRIR_DEMANDA')}
                disabled={workflowActionMutation.isPending}
              >
                {workflowActionMutation.isPending
                  ? 'Aplicando ação…'
                  : 'Reabrir Demanda'}
              </button>
              <Tooltip
                asChild
                text={RESPONSE_LINK_RESEND_EXPIRATION_MESSAGE}
                hideContent={!isResponseLinkResendExpired}
              >
                <button
                  type="button"
                  className={cn(
                    styles.actionSlot,
                    styles.actionPrimary,
                    isResponseLinkResendExpired &&
                      'cursor-not-allowed opacity-50',
                  )}
                  aria-disabled={isResponseLinkResendExpired}
                  onClick={() => {
                    if (isResponseLinkResendExpired) {
                      toast.error(RESPONSE_LINK_RESEND_EXPIRATION_MESSAGE)
                      return
                    }
                    setWorkflowCommentAction('REENVIAR_LINKS_RESPOSTA')
                  }}
                  disabled={resendResponseLinksMutation.isPending}
                >
                  {resendResponseLinksMutation.isPending
                    ? 'Reenviando…'
                    : 'Reenviar Links'}
                </button>
              </Tooltip>
            </>
          ) : null}
          {canReassignTicket ? (
            <button
              type="button"
              className={`${styles.actionSlot} ${styles.actionPrimary}`}
              onClick={() => setReassignOpen(true)}
            >
              Reatribuir Demanda
            </button>
          ) : null}
          {canSendEmail ? (
            <button
              type="button"
              className={`${styles.actionSlot} ${styles.actionPrimary}`}
              onClick={() => setWorkflowCommentAction('ENVIAR_EMAIL')}
              disabled={workflowActionMutation.isPending}
            >
              {workflowActionMutation.isPending
                ? 'Aplicando ação…'
                : 'Enviar E-mail'}
            </button>
          ) : null}
        </div>

        <div className={styles.tabsShell}>
          <div
            className={styles.tabBar}
            role="tablist"
            aria-label="Seções da demanda"
          >
            {visibleTabs.map((tab) => {
              const isActive = tab.id === activeTab
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`${styles.tabButton} ${isActive ? styles.tabButtonActive : ''}`}
                  onClick={() => requestTabChange(tab.id)}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          {activeTab === 'solicitante' ? (
            <TicketDetailTabSolicitante
              ref={solicitanteRef}
              ticketId={ticketId}
              requesterEmailRequired={
                !isPreliminarySurveyTypeName(cab?.ticket_type_name)
              }
            />
          ) : activeTab === 'chamado' ? (
            <TicketDetailTabChamado
              ref={chamadoRef}
              ticketId={ticketId}
              ticketStateId={allowedActionsQuery.data?.state_id}
              ticketStatus={cab?.status}
            />
          ) : activeTab === 'documentos' ? (
            <div className={styles.panel} role="tabpanel">
              <TicketDetailTabDocumentos ticketId={ticketId} />
            </div>
          ) : activeTab === 'services' ? (
            <div className={styles.panel} role="tabpanel">
              <TicketDetailTabServicos
                ref={servicosRef}
                ticketId={ticketId}
                internalNumber={cab?.internal_number}
                serviceParamsRequired={
                  !isPreliminarySurveyTypeName(cab?.ticket_type_name)
                }
              />
            </div>
          ) : activeTab === 'parecer_interno' ? (
            <div className={styles.panel} role="tabpanel">
              <TicketDetailTabParecerInterno
                ref={parecerRef}
                ticketId={ticketId}
              />
            </div>
          ) : activeTab === 'relatorio_demanda' ? (
            <div className={styles.panel} role="tabpanel">
              <TicketDetailTabRelatorioDemanda
                ref={relatorioRef}
                key={ticketId}
                ticketId={ticketId}
              />
            </div>
          ) : activeTab === 'historico' ? (
            <div className={styles.panel} role="tabpanel">
              <TicketDetailTabHistorico ticketId={ticketId} />
            </div>
          ) : activeTab === 'resposta' ? (
            <div className={styles.panel} role="tabpanel">
              <TicketDetailTabResposta ticketId={ticketId} />
            </div>
          ) : (
            <div className={styles.panelPlaceholder} role="tabpanel">
              {`Conteúdo da aba "${visibleTabs.find((t) => t.id === activeTab)?.label}" será implementado em seguida.`}
            </div>
          )}
        </div>

        <Dialog
          open={finalizeOpen}
          onOpenChange={(open) => {
            setFinalizeOpen(open)
            if (!open) setFinalizeComment('')
          }}
        >
          <DialogContent className={styles.reassignDialogContent}>
            <div className={styles.reassignDialogInner}>
              <DialogHeader className={styles.reassignDialogHeader}>
                <DialogTitle className={styles.reassignDialogTitle}>
                  Finalizar demanda?
                </DialogTitle>
              </DialogHeader>
              <div className={styles.reassignFields}>
                <div className={styles.reassignField}>
                  <p className={styles.reassignFieldMessage}>
                    O sistema validará os dados obrigatórios e a completude dos
                    serviços. Se estiver tudo correto, o status passará para
                    aguardando revisão.
                  </p>
                </div>
                <div className={styles.reassignField}>
                  <span className={styles.reassignLabel}>Despacho</span>
                  <Textarea
                    value={finalizeComment}
                    onChange={(event) => setFinalizeComment(event.target.value)}
                    placeholder="Digite o despacho da finalização"
                    className={styles.reassignTextarea}
                    disabled={finalizeMutation.isPending}
                  />
                </div>
              </div>
              <DialogFooter className={styles.footerActions}>
                <button
                  type="button"
                  className={`${styles.footerBtn} ${styles.footerBtnDefault}`}
                  onClick={() => setFinalizeOpen(false)}
                  disabled={finalizeMutation.isPending}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className={`${styles.footerBtn} ${styles.footerBtnPrimary}`}
                  disabled={
                    finalizeMutation.isPending ||
                    finalizeComment.trim().length === 0
                  }
                  onClick={() =>
                    finalizeMutation.mutate(finalizeComment.trim())
                  }
                >
                  {finalizeMutation.isPending ? 'Finalizando…' : 'Confirmar'}
                </button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog
          open={workflowCommentAction !== null}
          onOpenChange={(open) => {
            if (!open) {
              setWorkflowCommentAction(null)
              setWorkflowComment('')
            }
          }}
        >
          <DialogContent
            className={styles.reassignDialogContent}
            aria-describedby={undefined}
          >
            <div
              className={cn(
                styles.reassignDialogInner,
                isEmailRecipientAction && styles.workflowEmailDialogInner,
              )}
            >
              {!isEmailRecipientAction ? (
                <DialogHeader className={styles.reassignDialogHeader}>
                  <DialogTitle className={styles.reassignDialogTitle}>
                    {workflowCommentAction === 'FINALIZAR_SEM_ENCAMINHAR'
                      ? 'Finalizar sem encaminhar?'
                      : workflowCommentAction === 'BLOQUEAR'
                        ? 'Bloquear demanda?'
                        : workflowCommentAction === 'DESBLOQUEAR'
                          ? 'Desbloquear demanda?'
                          : workflowCommentAction === 'ENVIAR_PARA_REVISAO'
                            ? 'Enviar para revisão?'
                            : workflowCommentAction === 'REABRIR_DEMANDA'
                              ? 'Reabrir demanda?'
                              : 'Confirmar ação'}
                  </DialogTitle>
                </DialogHeader>
              ) : null}
              <div className={styles.reassignFields}>
                {!isEmailRecipientAction ? (
                  <div className={styles.reassignField}>
                    <p className={styles.reassignFieldMessage}>
                      {workflowCommentAction === 'FINALIZAR_SEM_ENCAMINHAR'
                        ? 'A demanda será encerrada sem envio de email. Essa ação segue as regras do fluxo configurado para o tipo de demanda.'
                        : workflowCommentAction === 'BLOQUEAR'
                          ? 'A demanda ficará bloqueada conforme as regras do sistema. Deseja continuar?'
                          : workflowCommentAction === 'DESBLOQUEAR'
                            ? 'A demanda será desbloqueada e seguirá o fluxo configurado. Deseja continuar?'
                            : workflowCommentAction === 'ENVIAR_PARA_REVISAO'
                              ? 'Adicione um despacho para registrar o contexto da revisão.'
                              : workflowCommentAction === 'REABRIR_DEMANDA'
                                ? 'A demanda será reaberta e retornará ao fluxo de trabalho.'
                                : 'A ação será aplicada à demanda.'}
                    </p>
                  </div>
                ) : null}
                {isEmailRecipientAction ? (
                  <div className={styles.workflowEmailContent}>
                    <h3 className={styles.workflowEmailTitle}>
                      {isResendResponseLinksAction
                        ? 'O e-mail de resposta será reenviado com links atualizados para:'
                        : 'Confirmar o envio do e-mail com a resposta do chamado para:'}
                    </h3>
                    <div className={styles.workflowEmailSelectWrap}>
                      <Popover>
                        <PopoverTrigger asChild>
                          <button
                            type="button"
                            className={cn(
                              styles.workflowEmailSelectTrigger,
                              'flex w-full cursor-pointer items-center justify-between gap-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50',
                            )}
                            disabled={
                              isConfirmDialogPending ||
                              notificationEmailsQuery.isLoading ||
                              (notificationEmailsQuery.data ?? []).length === 0
                            }
                          >
                            <span className="min-w-0 flex-1 truncate">
                              {notificationEmailsQuery.isLoading
                                ? 'Carregando e-mails...'
                                : (notificationEmailsQuery.data ?? [])
                                      .length === 0
                                  ? 'Sem e-mails para exibir'
                                  : (notificationEmailsQuery.data ?? [])[0]}
                            </span>
                            <ChevronDown
                              size={16}
                              className="shrink-0"
                              aria-hidden
                            />
                          </button>
                        </PopoverTrigger>
                        <PopoverContent
                          align="center"
                          sideOffset={4}
                          onOpenAutoFocus={(event) => event.preventDefault()}
                          className={cn(
                            styles.detailSelectContent,
                            styles.workflowEmailRecipientPopover,
                            'w-[var(--radix-popover-trigger-width)] max-w-none p-1',
                          )}
                          role="listbox"
                          aria-label="Destinatários do e-mail"
                        >
                          {(notificationEmailsQuery.data ?? []).map((email) => (
                            <div
                              key={email}
                              className={styles.workflowEmailRecipientRow}
                              role="option"
                              aria-selected="true"
                            >
                              <Check
                                className={styles.workflowEmailRecipientCheck}
                                aria-hidden
                              />
                              <span
                                className={styles.workflowEmailRecipientText}
                              >
                                {email}
                              </span>
                            </div>
                          ))}
                        </PopoverContent>
                      </Popover>
                      {notificationEmailsQuery.isError ? (
                        <p className={styles.reassignFieldMessageError}>
                          {getApiErrorMessage(notificationEmailsQuery.error)}
                        </p>
                      ) : null}
                    </div>
                    {isWorkflowEmailAction ? (
                      <div className={styles.reassignField}>
                        <span className={styles.reassignLabel}>Despacho</span>
                        <Textarea
                          value={workflowComment}
                          onChange={(event) =>
                            setWorkflowComment(event.target.value)
                          }
                          placeholder="Digite o despacho"
                          className={styles.reassignTextarea}
                          disabled={isConfirmDialogPending}
                        />
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className={styles.reassignField}>
                    <span className={styles.reassignLabel}>Despacho</span>
                    <Textarea
                      value={workflowComment}
                      onChange={(event) =>
                        setWorkflowComment(event.target.value)
                      }
                      placeholder="Digite o despacho"
                      className={styles.reassignTextarea}
                      disabled={workflowActionMutation.isPending}
                    />
                  </div>
                )}
              </div>
              <DialogFooter
                className={cn(
                  styles.footerActions,
                  isEmailRecipientAction && styles.footerActionsCentered,
                )}
              >
                <button
                  type="button"
                  className={`${styles.footerBtn} ${styles.footerBtnDefault}`}
                  onClick={() => {
                    setWorkflowCommentAction(null)
                    setWorkflowComment('')
                  }}
                  disabled={isConfirmDialogPending}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className={`${styles.footerBtn} ${styles.footerBtnPrimary}`}
                  disabled={
                    isConfirmDialogPending ||
                    (isWorkflowEmailAction &&
                      workflowComment.trim().length === 0) ||
                    (isEmailRecipientAction &&
                      (notificationEmailsQuery.isLoading ||
                        (notificationEmailsQuery.data ?? []).length === 0))
                  }
                  onClick={() => {
                    if (isResendResponseLinksAction) {
                      resendResponseLinksMutation.mutate()
                    } else if (workflowCommentAction) {
                      workflowActionMutation.mutate({
                        actionId: workflowCommentAction,
                        comment: workflowComment.trim(),
                      })
                    }
                  }}
                >
                  {isConfirmDialogPending
                    ? isResendResponseLinksAction
                      ? 'Reenviando…'
                      : 'Aplicando ação…'
                    : isResendResponseLinksAction
                      ? 'Reenviar Links'
                      : isWorkflowEmailAction
                        ? 'Enviar E-mail'
                        : 'Confirmar'}
                </button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog
          open={oficioOpen}
          onOpenChange={(open) => {
            setOficioOpen(open)
            if (open) setOficioAttachmentIndex(0)
          }}
        >
          <DialogContent
            className={cn(
              styles.oficioDialogContent,
              'translate-x-[-50%] translate-y-[-50%] sm:max-w-[min(96vw,1100px)]',
            )}
            aria-describedby={undefined}
          >
            <DialogHeader className={styles.oficioDialogHeader}>
              <DialogTitle className={styles.oficioDialogTitle}>
                Ofício
              </DialogTitle>
            </DialogHeader>
            <div className={styles.oficioDialogBody}>
              {oficioAttachmentsQuery.isLoading ? (
                <p className={styles.oficioDialogMessage}>
                  Carregando attachments…
                </p>
              ) : oficioAttachmentsQuery.isError ? (
                <p
                  className={`${styles.oficioDialogMessage} ${styles.oficioDialogError}`}
                >
                  {getApiErrorMessage(oficioAttachmentsQuery.error)}
                </p>
              ) : oficioAnexos.length === 0 ? (
                <p className={styles.oficioDialogMessage}>
                  Não há attachments nesta demanda.
                </p>
              ) : oficioBlobQuery.isLoading ||
                (oficioBlobQuery.data &&
                  !oficioPreviewUrl &&
                  !oficioBlobQuery.isError) ? (
                <p className={styles.oficioDialogMessage}>
                  Carregando arquivo…
                </p>
              ) : oficioBlobQuery.isError ? (
                <p
                  className={`${styles.oficioDialogMessage} ${styles.oficioDialogError}`}
                >
                  {isNotFoundError(oficioBlobQuery.error)
                    ? 'Este anexo não está mais disponível.'
                    : getApiErrorMessage(oficioBlobQuery.error)}
                </p>
              ) : oficioPreviewUrl ? (
                <>
                  <div className={styles.oficioAttachmentToolbar}>
                    <button
                      type="button"
                      className={styles.oficioAttachmentNavBtn}
                      aria-label="Anexo anterior"
                      disabled={oficioAttachmentIndex <= 0}
                      onClick={() =>
                        setOficioAttachmentIndex((i) => Math.max(0, i - 1))
                      }
                    >
                      <ChevronLeft size={22} aria-hidden />
                    </button>
                    <div className={styles.oficioAttachmentMeta}>
                      <span
                        className={styles.oficioAttachmentName}
                        title={oficioCurrentAttachment?.filename}
                      >
                        {oficioCurrentAttachment?.filename ?? '—'}
                      </span>
                      <span className={styles.oficioAttachmentCounter}>
                        {oficioAttachmentIndex + 1} / {oficioAnexos.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      className={styles.oficioAttachmentNavBtn}
                      aria-label="Próximo anexo"
                      disabled={
                        oficioAttachmentIndex >= oficioAnexos.length - 1
                      }
                      onClick={() =>
                        setOficioAttachmentIndex((i) =>
                          Math.min(oficioAnexos.length - 1, i + 1),
                        )
                      }
                    >
                      <ChevronRight size={22} aria-hidden />
                    </button>
                  </div>
                  <iframe
                    title={`Visualização: ${oficioCurrentAttachment?.filename ?? 'anexo'}`}
                    src={oficioPreviewUrl}
                    className={styles.oficioFrame}
                  />
                </>
              ) : (
                <p className={styles.oficioDialogMessage}>
                  Não foi possível exibir o arquivo neste navegador.
                </p>
              )}
            </div>
          </DialogContent>
        </Dialog>

        <Dialog
          open={relatorioTopicsModalOpen}
          onOpenChange={setRelatorioTopicsModalOpen}
        >
          <DialogContent
            className={styles.reassignDialogContent}
            aria-describedby={undefined}
          >
            <div className={styles.reassignDialogInner}>
              <DialogHeader className={styles.reassignDialogHeader}>
                <DialogTitle className={styles.reassignDialogTitle}>
                  Conteúdo do relatório PDF
                </DialogTitle>
              </DialogHeader>
              <div className={styles.reassignFields}>
                <div className={styles.reassignField}>
                  <p className={styles.reassignFieldMessage}>
                    Escolha quais seções incluir no relatório completo. Por
                    padrão, todas vêm marcadas.
                  </p>
                  <div className={styles.relatorioTopicsActionsRow}>
                    <button
                      type="button"
                      className={styles.relatorioTopicsToggleBtn}
                      onClick={() =>
                        setRelatorioTopicsDraft(
                          defaultTicketRelatorioCompletoTopics(),
                        )
                      }
                    >
                      Inteiro teor
                    </button>
                    <button
                      type="button"
                      className={styles.relatorioTopicsToggleBtn}
                      onClick={() =>
                        setRelatorioTopicsDraft({
                          t1: false,
                          t2: false,
                          t3: false,
                          t4: false,
                          t5: false,
                          t6: false,
                          t7: false,
                          t8: false,
                          t9: false,
                          t10: false,
                        })
                      }
                    >
                      Desmarcar todos
                    </button>
                  </div>
                  <div className={styles.relatorioTopicsList}>
                    {RELATORIO_COMPLETO_TOPIC_ITEMS.map((item, index) => (
                      <label
                        key={item.key}
                        className={styles.relatorioTopicCheckLabel}
                      >
                        <Checkbox
                          checked={relatorioTopicsDraft[item.key]}
                          onCheckedChange={(value) => {
                            setRelatorioTopicsDraft((prev) => ({
                              ...prev,
                              [item.key]: value === true,
                            }))
                          }}
                        />
                        <span className={styles.relatorioTopicCheckTitle}>
                          {`Tópico ${index + 1} — ${item.title}`}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <DialogFooter className={styles.footerActions}>
                <button
                  type="button"
                  className={`${styles.footerBtn} ${styles.footerBtnDefault}`}
                  onClick={() => setRelatorioTopicsModalOpen(false)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className={`${styles.footerBtn} ${styles.footerBtnPrimary}`}
                  onClick={() => {
                    const anySelected =
                      Object.values(relatorioTopicsDraft).some(Boolean)
                    if (!anySelected) {
                      toast.error('Selecione pelo menos um tópico.')
                      return
                    }
                    setRelatorioFetchTopics({ ...relatorioTopicsDraft })
                    setRelatorioRequestId((n) => n + 1)
                    setRelatorioTopicsModalOpen(false)
                    setRelatorioOpen(true)
                  }}
                >
                  Gerar relatório
                </button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={relatorioOpen} onOpenChange={setRelatorioOpen}>
          <DialogContent
            className={cn(
              styles.oficioDialogContent,
              'translate-x-[-50%] translate-y-[-50%] sm:max-w-[min(96vw,1100px)]',
            )}
            aria-describedby={undefined}
          >
            <DialogHeader className={styles.oficioDialogHeader}>
              <DialogTitle className={styles.oficioDialogTitle}>
                Relatório completo
              </DialogTitle>
            </DialogHeader>
            <div className={styles.oficioDialogBody}>
              {relatorioQuery.isLoading ||
              (relatorioQuery.data &&
                !relatorioPreviewUrl &&
                !relatorioQuery.isError) ? (
                <p className={styles.oficioDialogMessage}>Gerando relatório…</p>
              ) : relatorioQuery.isError ? (
                <p
                  className={`${styles.oficioDialogMessage} ${styles.oficioDialogError}`}
                >
                  {isNotFoundError(relatorioQuery.error)
                    ? 'Relatório não disponível para esta demanda.'
                    : getApiErrorMessage(relatorioQuery.error)}
                </p>
              ) : relatorioPreviewUrl ? (
                <iframe
                  title="Visualização do relatório completo"
                  src={relatorioPreviewUrl}
                  className={styles.oficioFrame}
                />
              ) : (
                <p className={styles.oficioDialogMessage}>
                  Não foi possível exibir o arquivo neste navegador.
                </p>
              )}
            </div>
          </DialogContent>
        </Dialog>

        <Dialog
          open={reassignOpen}
          onOpenChange={(open) => {
            setReassignOpen(open)
            if (!open) setReassignComment('')
          }}
        >
          <DialogContent
            className={styles.reassignDialogContent}
            aria-describedby={undefined}
          >
            <div className={styles.reassignDialogInner}>
              <DialogHeader className={styles.reassignDialogHeader}>
                <DialogTitle className={styles.reassignDialogTitle}>
                  Reatribuir demanda
                </DialogTitle>
              </DialogHeader>

              <div className={styles.reassignFields}>
                <div className={styles.reassignField}>
                  <span className={styles.reassignLabel}>Equipe</span>
                  <Select
                    value={selectedTeamId || undefined}
                    onValueChange={setSelectedTeamId}
                    disabled={
                      teamsByRoleQuery.isLoading || reassignMutation.isPending
                    }
                  >
                    <SelectTrigger
                      className={`h-11 ${styles.detailSelectTrigger}`}
                    >
                      <SelectValue
                        placeholder={
                          teamsByRoleQuery.isLoading
                            ? 'Carregando…'
                            : 'Selecione'
                        }
                      />
                    </SelectTrigger>
                    <SelectContent className={styles.detailSelectContent}>
                      {(teamsByRoleQuery.data ?? []).map(
                        (team: TeamIdNameOut) => (
                          <SelectItem
                            key={team.id}
                            value={team.id}
                            className={styles.detailSelectItem}
                          >
                            {team.name}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                  {teamsByRoleQuery.isError ? (
                    <p className={styles.reassignFieldMessageError}>
                      {getApiErrorMessage(teamsByRoleQuery.error)}
                    </p>
                  ) : !teamsByRoleQuery.isLoading &&
                    (teamsByRoleQuery.data ?? []).length === 0 ? (
                    <p className={styles.reassignFieldMessage}>
                      Nenhuma equipe disponível para seu perfil.
                    </p>
                  ) : null}
                </div>

                <div className={styles.reassignField}>
                  <span className={styles.reassignLabel}>Responsável</span>
                  <Popover
                    open={responsiblePopoverOpen}
                    onOpenChange={setResponsiblePopoverOpen}
                  >
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className={styles.reassignMultiTrigger}
                        disabled={
                          !selectedTeamId ||
                          teamMembersByRoleQuery.isLoading ||
                          reassignMutation.isPending
                        }
                      >
                        <span
                          className={
                            selectedResponsibleLabels.length > 0
                              ? styles.reassignMultiValue
                              : styles.reassignMultiPlaceholder
                          }
                        >
                          {selectedResponsibleLabels.length > 0
                            ? selectedResponsibleLabels.join(', ')
                            : teamMembersByRoleQuery.isLoading
                              ? 'Carregando…'
                              : 'Selecione'}
                        </span>
                        <ChevronDown size={20} aria-hidden />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent
                      align="start"
                      className={styles.reassignPopoverContent}
                    >
                      {teamMembersByRoleQuery.isLoading ? (
                        <p className={styles.reassignPopoverMessage}>
                          Carregando responsáveis…
                        </p>
                      ) : teamMembersByRoleQuery.isError ? (
                        <p
                          className={`${styles.reassignPopoverMessage} ${styles.reassignPopoverError}`}
                        >
                          {getApiErrorMessage(teamMembersByRoleQuery.error)}
                        </p>
                      ) : (teamMembersByRoleQuery.data ?? []).length === 0 ? (
                        <p className={styles.reassignPopoverMessage}>
                          Nenhum responsável disponível.
                        </p>
                      ) : (
                        <div className={styles.reassignOptions}>
                          {(teamMembersByRoleQuery.data ?? []).map(
                            (member: TeamMemberUserOut) => {
                              const checked = selectedResponsibleIds.includes(
                                member.user_id,
                              )
                              return (
                                <label
                                  key={member.user_id}
                                  className={styles.reassignOption}
                                >
                                  <Checkbox
                                    checked={checked}
                                    onCheckedChange={(value) => {
                                      setSelectedResponsibleIds((prev) => {
                                        const enabled = value === true
                                        if (enabled) {
                                          return prev.includes(member.user_id)
                                            ? prev
                                            : [...prev, member.user_id]
                                        }
                                        return prev.filter(
                                          (id) => id !== member.user_id,
                                        )
                                      })
                                    }}
                                    disabled={reassignMutation.isPending}
                                  />
                                  <span className={styles.reassignOptionLabel}>
                                    {member.role
                                      ? `${member.user_name} (${member.role})`
                                      : member.user_name}
                                  </span>
                                </label>
                              )
                            },
                          )}
                        </div>
                      )}
                    </PopoverContent>
                  </Popover>
                </div>

                <div className={styles.reassignPriorityWrap}>
                  <span className={styles.reassignLabel}>Definir priority</span>
                  <div className={styles.reassignPriorityRow}>
                    {(['URGENTE', 'ALTA', 'ROTINA'] as const).map(
                      (priority) => {
                        const active = selectedPriority === priority
                        return (
                          <button
                            key={priority}
                            type="button"
                            className={`${styles.reassignPriorityBtn} ${active ? styles.reassignPriorityBtnActive : ''}`}
                            onClick={() =>
                              setSelectedPriority((prev) =>
                                prev === priority ? null : priority,
                              )
                            }
                            disabled={reassignMutation.isPending}
                          >
                            {formatReassignPriorityLabel(priority)}
                          </button>
                        )
                      },
                    )}
                  </div>
                </div>

                <div className={styles.reassignField}>
                  <span className={styles.reassignLabel}>Despacho</span>
                  <Textarea
                    value={reassignComment}
                    onChange={(event) => setReassignComment(event.target.value)}
                    placeholder="Digite o despacho da reatribuição"
                    className={styles.reassignTextarea}
                    disabled={reassignMutation.isPending}
                  />
                </div>
              </div>

              <div className={styles.reassignSubmitRow}>
                <button
                  type="button"
                  className={`${styles.footerBtn} ${styles.footerBtnPrimary}`}
                  onClick={() => reassignMutation.mutate()}
                  disabled={!canSubmitReassignment}
                >
                  {reassignMutation.isPending
                    ? 'Reatribuindo…'
                    : 'Reatribuir Demanda'}
                </button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <TicketDetailUnsavedDialog
          open={unsavedDialogOpen}
          onOpenChange={(open) => {
            if (!open && !guardActionPending) closeUnsavedDialog()
          }}
          pending={guardActionPending}
          onCancel={closeUnsavedDialog}
          onDiscard={handleUnsavedDiscard}
          onSave={() => {
            handleUnsavedSave().catch(() => {})
          }}
        />
      </div>
    </div>
  )
}
