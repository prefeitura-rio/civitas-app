'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  createTermsDraft,
  deactivateTermsVersion,
  deleteTermsDraft,
  getTermsVersion,
  listTermsVersions,
  publishTermsVersion,
  updateTermsDraft,
} from '@/http/terms-of-use'
import type { TermsVersionPayload } from '@/http/terms-of-use/types'

export const TERMS_VERSIONS_QUERY_KEY = ['terms-of-use', 'versions'] as const

export function useTermsVersions() {
  return useQuery({
    queryKey: TERMS_VERSIONS_QUERY_KEY,
    queryFn: listTermsVersions,
  })
}

export function useTermsVersion(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: [...TERMS_VERSIONS_QUERY_KEY, id],
    queryFn: () => getTermsVersion(id!),
    enabled: Boolean(id) && enabled,
    staleTime: 30_000,
  })
}

export function useCreateTermsDraft() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: TermsVersionPayload) => createTermsDraft(payload),
    onSuccess: (created) => {
      queryClient.setQueryData(
        [...TERMS_VERSIONS_QUERY_KEY, created.id],
        created,
      )
      return queryClient.invalidateQueries({
        queryKey: TERMS_VERSIONS_QUERY_KEY,
        exact: true,
      })
    },
  })
}

export function useUpdateTermsDraft() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string
      payload: TermsVersionPayload
    }) => updateTermsDraft(id, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(
        [...TERMS_VERSIONS_QUERY_KEY, updated.id],
        updated,
      )
      return queryClient.invalidateQueries({
        queryKey: TERMS_VERSIONS_QUERY_KEY,
        exact: true,
      })
    },
  })
}

export function useDeleteTermsDraft() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteTermsDraft(id),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({
        queryKey: [...TERMS_VERSIONS_QUERY_KEY, id],
      })
      return queryClient.invalidateQueries({
        queryKey: TERMS_VERSIONS_QUERY_KEY,
        exact: true,
      })
    },
  })
}

export function usePublishTermsVersion() {
  // Publicar torna a nova versão obrigatória para todos os usuários (inclusive
  // o publicador), fazendo os endpoints retornarem 403 terms_acceptance_required.
  // O chamador redireciona imediatamente para /termo-de-uso; não invalidar aqui
  // evita corrida com o interceptor 403.
  return useMutation({
    mutationFn: (id: string) => publishTermsVersion(id),
  })
}

export function useDeactivateTermsVersion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deactivateTermsVersion(id),
    onSuccess: () => {
      return queryClient.invalidateQueries({
        queryKey: TERMS_VERSIONS_QUERY_KEY,
      })
    },
  })
}
