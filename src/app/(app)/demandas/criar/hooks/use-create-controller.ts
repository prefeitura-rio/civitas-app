'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type { AxiosResponse } from 'axios'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { type FieldErrors, useFieldArray, useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { useDebounce } from '@/components/custom/multiselect-with-search'
import { getTicketNatures } from '@/http/get-ticket-natures/get-ticket-natures'
import { searchOperationsPaginated } from '@/http/operations/search-operations'
import { getTeamsList } from '@/http/teams/get-teams'
import {
  getTicketTypes,
  type TicketType,
} from '@/http/ticket-types/get-ticket.types'
import { addConventionalPendingAttachments } from '@/http/tickets/add-conventional-pending-attachments'
import { convertTicketToConventional } from '@/http/tickets/convert-ticket-to-conventional'
import { createTicket } from '@/http/tickets/create-ticket'
import { getTicketById } from '@/http/tickets/get-ticket-by-id'
import { getTicketsSelect } from '@/http/tickets/get-tickets-list'
import {
  getTicketAttachments,
  type TicketAttachmentOut,
} from '@/http/tickets/ticket-attachments'
import { getApiErrorMessage } from '@/utils/error-handlers'
import { isAllowedTicketAttachment } from '@/utils/ticket-attachment-validation'
import { isPreliminarySurveyTypeName } from '@/utils/ticket-types'

import type {
  OpenServiceKey,
  SectionKey,
} from '../ticket-create/ticket-create.constant'
import {
  buildTicketAssociatePayload,
  buildTicketCreatePayload,
  mapTicketOutToCreateForm,
} from '../ticket-create/ticket-create.mapper'
import { getConditionalFieldErrors } from '../ticket-create/ticket-create-conditional-fields'
import { getTicketCreateServiceItemError } from '../ticket-create/ticket-create-form-errors'
import {
  type TicketCreateForm,
  ticketCreateSchema,
} from '../ticket-create/ticket-create-schema'

const OPERATION_SEARCH_PAGE_SIZE = 20
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024

const TICKET_TYPE_RESTRITA_LABEL = 'requisição restrita'
const TEAM_COORDENADORES_LABEL = 'coordenadores'

function normalizeCatalogLabel(value: string) {
  return value.trim().toLowerCase()
}

const NO_ATTACHMENTS: TicketAttachmentOut[] = []

function associarChamadoIdOrNull(value?: string | null): string | null {
  if (value == null) return null
  const trimmed = value.trim()
  return trimmed.length ? trimmed : null
}

function isConvencionalTicketType(ticketTypeName: string | null | undefined) {
  return (ticketTypeName ?? '').trim().toLowerCase() === 'convencional'
}

function mergeItemErrors<T>(zodErrors: T | undefined, extra: T): T {
  if (!Array.isArray(zodErrors) || !Array.isArray(extra)) return extra
  const length = Math.max(zodErrors.length, extra.length)
  return Array.from({ length }, (_, i) =>
    zodErrors[i] || extra[i] ? { ...zodErrors[i], ...extra[i] } : undefined,
  ) as T
}

export function useTicketCreateController() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [files, setFiles] = useState<File[]>([])
  const [linkedAttachments, setLinkedAttachments] = useState<{
    ticketId: string
    attachments: TicketAttachmentOut[]
  } | null>(null)
  const [serviceModalOpen, setServiceModalOpen] = useState<OpenServiceKey>(null)
  const [serviceModalEditIndex, setServiceModalEditIndex] = useState<
    number | null
  >(null)

  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>(
    {
      info: true,
      requester: true,
      services: true,
      internal: true,
      comment: true,
      attachments: true,
    },
  )

  const [ticketSearch, setTicketSearch] = useState('')
  const debouncedTicketSearch = useDebounce(ticketSearch, 350)
  const [ticketPopoverOpen, setTicketPopoverOpen] = useState(false)
  const [selectedTicketLabel, setSelectedTicketLabel] = useState('')
  const [
    selectedAssociatedTicketTypeName,
    setSelectedAssociatedTicketTypeName,
  ] = useState<string | null>(null)

  const [operationSearch, setOperationSearch] = useState('')
  const debouncedOperationSearch = useDebounce(operationSearch, 350)
  const [operationPopoverOpen, setOperationPopoverOpen] = useState(false)
  const [selectedOperationLabel, setSelectedOperationLabel] = useState('')

  const defaultValues = useMemo<TicketCreateForm>(
    () => ({
      linked_ticket_id: null,
      ticket_type_id: '',
      operation_id: '',
      procedure_number: null,
      official_letter_number: null,
      base_date: null,
      nature_id: '',
      has_press_alias: false,
      press_alias: null,
      article_link: null,
      has_correspondence_address: false,
      correspondence_neighborhood: null,
      correspondence_street: null,
      correspondence_number: null,
      requester: {
        name: '',
        phone: '',
        email: null,
      },
      focal_points: [],
      team_id: '',
      priority: null,
      initial_comment: null,
      plate_search: [],
      radar_search: [],
      electronic_fence: [],
      image_search: [],
      correlated_plates: [],
      joint_plates: [],
      image_reservation: [],
      image_analysis: [],
      other: [],
      atlas_civitas: [],
    }),
    [],
  )

  const requesterEmailRequiredRef = useRef(true)
  const form = useForm<TicketCreateForm>({
    resolver: async (values, context, options) => {
      const result = await zodResolver(ticketCreateSchema)(
        values,
        context,
        options,
      )
      const conditional = getConditionalFieldErrors(values, {
        requesterEmailRequired: requesterEmailRequiredRef.current,
        serviceParamsRequired: requesterEmailRequiredRef.current,
      })
      if (Object.keys(conditional).length === 0) return result
      const errors = result.errors as FieldErrors<TicketCreateForm>
      const requester =
        errors.requester || conditional.requester
          ? { ...errors.requester, ...conditional.requester }
          : undefined
      const radarSearch = conditional.radar_search
        ? mergeItemErrors(errors.radar_search, conditional.radar_search)
        : undefined
      return {
        values: {},
        errors: {
          ...errors,
          ...conditional,
          ...(requester && { requester }),
          ...(radarSearch && { radar_search: radarSearch }),
        },
      }
    },
    defaultValues,
  })

  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    reset,
    trigger,
    formState: { isSubmitting, errors },
  } = form

  const possuiApelido = watch('has_press_alias')
  const possuiEnderecoCorrespondencia = watch('has_correspondence_address')
  const tipoChamadoId = watch('ticket_type_id')

  const focalPoints = useFieldArray({ control, name: 'focal_points' })
  const buscaPorPlaca = useFieldArray({ control, name: 'plate_search' })
  const buscaPorRadar = useFieldArray({ control, name: 'radar_search' })
  const cercoEletronico = useFieldArray({ control, name: 'electronic_fence' })
  const buscaPorImagem = useFieldArray({ control, name: 'image_search' })
  const placasCorrelatas = useFieldArray({ control, name: 'correlated_plates' })
  const placasConjuntas = useFieldArray({ control, name: 'joint_plates' })
  const reservaDeImagem = useFieldArray({ control, name: 'image_reservation' })
  const analiseDeImagem = useFieldArray({ control, name: 'image_analysis' })
  const otherServices = useFieldArray({ control, name: 'other' })
  const atlasCivitas = useFieldArray({ control, name: 'atlas_civitas' })

  const operationsSearchQuery = useInfiniteQuery({
    queryKey: ['operations', 'search', debouncedOperationSearch],
    queryFn: ({ pageParam }) =>
      searchOperationsPaginated({
        search: debouncedOperationSearch.trim(),
        page: pageParam,
        size: OPERATION_SEARCH_PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.pages ? lastPage.page + 1 : undefined,
    enabled: operationPopoverOpen,
    staleTime: 1000 * 60 * 5,
  })

  const ticketTypesQuery = useQuery({
    queryKey: ['ticket-types', 'select'],
    queryFn: () => getTicketTypes({ isActive: true }),
  })

  const ticketNaturesQuery = useQuery({
    queryKey: ['ticket-natures', 'select'],
    queryFn: () => getTicketNatures({ isActive: true }),
  })

  const ticketsQuery = useQuery({
    queryKey: ['tickets', 'search', debouncedTicketSearch],
    queryFn: () => getTicketsSelect({ search: debouncedTicketSearch.trim() }),
    enabled: ticketPopoverOpen,
  })

  const teamsQuery = useQuery({
    queryKey: ['teams', 'list', 'select'],
    queryFn: () => getTeamsList(),
  })

  const applyAssociatedTicketMutation = useMutation({
    mutationFn: async ({ ticketId }: { ticketId: string }) => {
      const [ticket, attachments] = await Promise.all([
        getTicketById(ticketId),
        getTicketAttachments(ticketId).catch(() => null),
      ])
      return { ticket, ticketId, attachments }
    },
    onSuccess: ({ ticket, ticketId, attachments }) => {
      if (getValues('linked_ticket_id') !== ticketId) return
      const cached = queryClient.getQueryData<AxiosResponse<TicketType[]>>([
        'ticket-types',
        'select',
      ])
      const types = cached?.data ?? []
      const conventional = types.find(
        (t) => t.name.trim().toLowerCase() === 'convencional',
      )
      if (!conventional) {
        toast.error('Tipo "Convencional" não encontrado no catálogo.')
        setValue('linked_ticket_id', null)
        setSelectedTicketLabel('')
        setSelectedAssociatedTicketTypeName(null)
        setTicketSearch('')
        setLinkedAttachments(null)
        return
      }
      const values = mapTicketOutToCreateForm(ticket, {
        linked_ticket_id: ticketId,
        ticket_type_id: conventional.id,
      })
      reset(values)
      setSelectedOperationLabel(ticket.requester_operation ?? '')
      setOperationSearch('')
      setOperationPopoverOpen(false)
      setFiles([])
      setLinkedAttachments({ ticketId, attachments: attachments ?? [] })
      if (attachments === null) {
        toast.warning('Não foi possível carregar os anexos já registrados.')
      }
      closeServiceModal()
    },
    onError: (error, { ticketId }) => {
      if (getValues('linked_ticket_id') !== ticketId) return
      toast.error(getApiErrorMessage(error))
      setValue('linked_ticket_id', null)
      setSelectedTicketLabel('')
      setSelectedAssociatedTicketTypeName(null)
      setTicketSearch('')
      setLinkedAttachments(null)
    },
  })

  const convertToConventionalMutation = useMutation({
    mutationFn: async ({
      ticketId,
      payload,
      files: filesToSend = [],
    }: {
      ticketId: string
      payload: unknown
      files?: File[]
      saveAndNew?: boolean
    }) => convertTicketToConventional(ticketId, payload, filesToSend),
    onSuccess: (_data, variables) => {
      toast.success('Demanda convertida para convencional com sucesso.')
      if (variables.saveAndNew) {
        const current = getValues()
        reset({
          ...current,
          plate_search: [],
          radar_search: [],
          electronic_fence: [],
          image_search: [],
          correlated_plates: [],
          joint_plates: [],
          image_reservation: [],
          image_analysis: [],
          other: [],
          atlas_civitas: [],
        })
        setFiles([])
        closeServiceModal()
      } else {
        router.push('/demandas')
      }
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  })

  const addConventionalPendingAttachmentsMutation = useMutation({
    mutationFn: async ({
      ticketId,
      payload,
      files: filesToSend,
    }: {
      ticketId: string
      payload: unknown
      files: File[]
      saveAndNew?: boolean
    }) => addConventionalPendingAttachments(ticketId, payload, filesToSend),
    onSuccess: (_data, variables) => {
      toast.success('Anexos adicionados à demanda convencional com sucesso.')
      if (variables.saveAndNew) {
        const current = getValues()
        reset({
          ...current,
          plate_search: [],
          radar_search: [],
          electronic_fence: [],
          image_search: [],
          correlated_plates: [],
          joint_plates: [],
          image_reservation: [],
          image_analysis: [],
          other: [],
          atlas_civitas: [],
        })
        setFiles([])
        closeServiceModal()
      } else {
        router.push('/demandas')
      }
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  })

  const createMutation = useMutation({
    mutationFn: async ({
      payload,
      files: filesToSend,
    }: {
      payload: unknown
      files: File[]
      saveAndNew?: boolean
    }) => createTicket(payload, filesToSend),
    onSuccess: (_data, variables) => {
      toast.success('Demanda criada com sucesso.')
      if (variables.saveAndNew) {
        const current = getValues()
        reset({
          ...current,
          plate_search: [],
          radar_search: [],
          electronic_fence: [],
          image_search: [],
          correlated_plates: [],
          joint_plates: [],
          image_reservation: [],
          image_analysis: [],
          other: [],
          atlas_civitas: [],
        })
        setFiles([])
        closeServiceModal()
      } else {
        router.push('/demandas')
      }
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  })

  const operationOptions = useMemo(
    () =>
      (operationsSearchQuery.data?.pages ?? []).flatMap((page) =>
        page.items.map((item) => ({
          label: item.title,
          value: item.id,
        })),
      ),
    [operationsSearchQuery.data],
  )
  const ticketTypes = ticketTypesQuery.data?.data ?? []
  const ticketNatures = ticketNaturesQuery.data?.data ?? []
  const tickets = ticketsQuery.data?.data ?? []
  const teams = teamsQuery.data?.data ?? []

  useEffect(() => {
    if (!tipoChamadoId || ticketTypes.length === 0 || teams.length === 0) return

    const selectedType = ticketTypes.find((t) => t.id === tipoChamadoId)
    if (!selectedType) return

    const isRestrita =
      normalizeCatalogLabel(selectedType.name) === TICKET_TYPE_RESTRITA_LABEL
    if (!isRestrita) return

    const coordTeam = teams.find(
      (team) => normalizeCatalogLabel(team.name) === TEAM_COORDENADORES_LABEL,
    )
    if (!coordTeam) return

    const currentEquipeId = getValues('team_id')
    if (currentEquipeId === coordTeam.id) return

    setValue('team_id', coordTeam.id, {
      shouldValidate: true,
      shouldDirty: true,
    })
  }, [tipoChamadoId, ticketTypes, teams, getValues, setValue])

  const isOperationsSearching =
    operationsSearchQuery.isFetching &&
    !operationsSearchQuery.isFetchingNextPage
  const isOperationsLoadingMore = operationsSearchQuery.isFetchingNextPage
  const hasMoreOperations = operationsSearchQuery.hasNextPage ?? false
  const isTicketTypesLoading = ticketTypesQuery.isLoading
  const isTicketNaturesLoading = ticketNaturesQuery.isLoading
  const isTicketsLoading = ticketsQuery.isLoading
  const isTeamsLoading = teamsQuery.isLoading
  const serviceModalValidationError =
    serviceModalOpen && serviceModalEditIndex !== null
      ? getTicketCreateServiceItemError(
          errors,
          serviceModalOpen,
          serviceModalEditIndex,
        )
      : undefined

  const linkedTicketId = watch('linked_ticket_id')
  const selectedTicketTypeName =
    ticketTypes.find((type) => type.id === tipoChamadoId)?.name ?? ''
  const requesterEmailRequired =
    Boolean(associarChamadoIdOrNull(linkedTicketId)) ||
    !isPreliminarySurveyTypeName(selectedTicketTypeName)
  requesterEmailRequiredRef.current = requesterEmailRequired
  const existingAttachments =
    linkedAttachments && linkedAttachments.ticketId === linkedTicketId
      ? linkedAttachments.attachments
      : NO_ATTACHMENTS

  const isLoading =
    isSubmitting ||
    createMutation.isPending ||
    convertToConventionalMutation.isPending ||
    addConventionalPendingAttachmentsMutation.isPending ||
    isTeamsLoading ||
    applyAssociatedTicketMutation.isPending

  async function applyAssociatedTicketFromSearch(
    ticketId: string,
    titulo: string,
    ticketTypeName: string,
  ) {
    setSelectedTicketLabel(titulo)
    setTicketSearch(titulo)
    setSelectedAssociatedTicketTypeName(ticketTypeName)
    setValue('linked_ticket_id', ticketId)
    await applyAssociatedTicketMutation.mutateAsync({ ticketId })
  }

  function toggleSection(key: SectionKey) {
    setOpenSections((prev) => ({
      ...prev,
      [key]: !prev[key],
    }))
  }

  function onDropFiles(inputFiles: FileList | null) {
    if (!inputFiles?.length) return

    const accepted: File[] = []
    const invalidType: string[] = []
    const invalidSize: string[] = []

    for (const file of Array.from(inputFiles)) {
      if (!isAllowedTicketAttachment(file.name)) {
        invalidType.push(file.name)
        continue
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        invalidSize.push(file.name)
        continue
      }
      accepted.push(file)
    }

    if (invalidType.length > 0) {
      toast.error('Formato de arquivo não permitido.', {
        description:
          'Anexe apenas PDF, DOC, DOCX, XLS, XLSX, JPEG, JPG ou PNG. ' +
          (invalidType.length <= 3
            ? invalidType.join(', ')
            : `${invalidType.slice(0, 3).join(', ')} e mais ${invalidType.length - 3}`),
      })
    }

    if (invalidSize.length > 0) {
      toast.error('Arquivo acima do limite de 10MB.', {
        description:
          invalidSize.length <= 3
            ? invalidSize.join(', ')
            : `${invalidSize.slice(0, 3).join(', ')} e mais ${invalidSize.length - 3}`,
      })
    }

    if (accepted.length > 0) {
      setFiles((prev) => [...prev, ...accepted])
    }
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }

  async function onSubmit(data: TicketCreateForm) {
    const associarId = associarChamadoIdOrNull(data.linked_ticket_id)
    if (associarId) {
      const payload = buildTicketAssociatePayload(data)
      if (isConvencionalTicketType(selectedAssociatedTicketTypeName)) {
        await addConventionalPendingAttachmentsMutation.mutateAsync({
          ticketId: associarId,
          payload,
          files,
          saveAndNew: false,
        })
      } else {
        await convertToConventionalMutation.mutateAsync({
          ticketId: associarId,
          payload,
          files,
          saveAndNew: false,
        })
      }
      return
    }
    const payload = buildTicketCreatePayload(data)
    await createMutation.mutateAsync({ payload, files })
  }

  async function onSubmitFromEmail(
    data: TicketCreateForm,
    emailId?: string | null,
    filesForTicket?: File[],
    options?: { saveAndNew?: boolean },
  ) {
    const associarId = associarChamadoIdOrNull(data.linked_ticket_id)
    if (associarId) {
      const payload = buildTicketAssociatePayload(data, { emailId })
      if (isConvencionalTicketType(selectedAssociatedTicketTypeName)) {
        await addConventionalPendingAttachmentsMutation.mutateAsync({
          ticketId: associarId,
          payload,
          files: filesForTicket ?? files,
          saveAndNew: options?.saveAndNew ?? false,
        })
      } else {
        await convertToConventionalMutation.mutateAsync({
          ticketId: associarId,
          payload,
          files: filesForTicket ?? files,
          saveAndNew: options?.saveAndNew ?? false,
        })
      }
      return
    }
    const basePayload = buildTicketCreatePayload(data)
    const payload = emailId
      ? { ...basePayload, email_id: emailId }
      : basePayload
    await createMutation.mutateAsync({
      payload,
      files: filesForTicket ?? files,
      saveAndNew: options?.saveAndNew ?? false,
    })
  }

  function handleOpenService(service: OpenServiceKey) {
    setServiceModalEditIndex(null)
    setServiceModalOpen(service)
  }

  function openServiceModalForEdit(service: OpenServiceKey, index: number) {
    setServiceModalEditIndex(index)
    setServiceModalOpen(service)
  }

  function closeServiceModal() {
    setServiceModalOpen(null)
    setServiceModalEditIndex(null)
  }

  function resetFormToDefaults() {
    reset(defaultValues)
    setFiles([])
    setLinkedAttachments(null)
    setSelectedTicketLabel('')
    setSelectedAssociatedTicketTypeName(null)
    setTicketSearch('')
    setTicketPopoverOpen(false)
    setSelectedOperationLabel('')
    setOperationSearch('')
    setOperationPopoverOpen(false)
    closeServiceModal()
  }

  return {
    form,
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    reset,
    trigger,
    errors,
    possuiApelido,
    possuiEnderecoCorrespondencia,
    isLoading,
    isOperationsSearching,
    isOperationsLoadingMore,
    hasMoreOperations,
    fetchMoreOperations: operationsSearchQuery.fetchNextPage,
    isTicketTypesLoading,
    isTicketNaturesLoading,
    isTicketsLoading,
    isApplyingAssociatedTicket: applyAssociatedTicketMutation.isPending,
    isConvertingToConventional: convertToConventionalMutation.isPending,
    isAddingConventionalAttachments:
      addConventionalPendingAttachmentsMutation.isPending,
    selectedAssociatedTicketTypeName,
    isTeamsLoading,
    operationOptions,
    ticketTypes,
    ticketNatures,
    tickets,
    teams,
    files,
    existingAttachments,
    openSections,
    serviceModalOpen,
    serviceModalEditIndex,
    serviceModalValidationError,
    requesterEmailRequired,
    ticketSearch,
    ticketPopoverOpen,
    selectedTicketLabel,
    operationSearch,
    operationPopoverOpen,
    selectedOperationLabel,

    focalPoints,
    buscaPorPlaca,
    buscaPorRadar,
    cercoEletronico,
    buscaPorImagem,
    placasCorrelatas,
    placasConjuntas,
    reservaDeImagem,
    analiseDeImagem,
    other: otherServices,
    atlasCivitas,

    defaultValues,

    setTicketSearch,
    setTicketPopoverOpen,
    setSelectedTicketLabel,
    setOperationSearch,
    setOperationPopoverOpen,
    setSelectedOperationLabel,

    applyAssociatedTicketFromSearch,

    toggleSection,
    onDropFiles,
    removeFile,
    onSubmit,
    onSubmitFromEmail,
    handleOpenService,
    openServiceModalForEdit,
    closeServiceModal,
    resetFormToDefaults,
  }
}
