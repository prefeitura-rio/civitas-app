import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'

import { config } from '@/config'
import {
  TERMS_VERSIONS_QUERY_KEY,
  useCreateTermsDraft,
  useDeactivateTermsVersion,
  useDeleteTermsDraft,
  usePublishTermsVersion,
  useTermsVersion,
  useTermsVersions,
  useUpdateTermsDraft,
} from '@/hooks/useQueries/useTermsVersions'
import {
  createTermsDraft,
  deactivateTermsVersion,
  deleteTermsDraft,
  getTermsVersion,
  listTermsVersions,
  publishTermsVersion,
  updateTermsDraft,
} from '@/http/terms-of-use'
import type {
  TermsVersionDetail,
  TermsVersionPayload,
  TermsVersionSummary,
} from '@/http/terms-of-use/types'
import { api } from '@/lib/api'
import {
  type CurrentTerms,
  fetchCurrentTerms,
  TermsStatusError,
} from '@/lib/terms-of-use'

jest.mock('@/lib/api', () => ({
  api: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  },
}))

const mockedApi = api as jest.Mocked<typeof api>

const sampleSummary: TermsVersionSummary = {
  id: 'version-1',
  version: '1.1',
  title: 'Termo de Uso e Responsabilidade do APP CIVITAS',
  subtitle: 'CIVITAS Rio',
  effective_label: 'Janeiro/2027',
  change_summary: 'Ajuste na cláusula 5.3',
  status: 'draft',
  content_sha256: null,
  created_at: '2026-12-04T18:00:00Z',
  updated_at: '2026-12-04T18:10:00Z',
  published_at: null,
  deactivated_at: null,
  created_by_name: 'Fulano',
  updated_by_name: 'Fulano',
  acceptance_count: 0,
}

const sampleDetail: TermsVersionDetail = {
  ...sampleSummary,
  content_markdown: '## 1. Objeto\n\nTexto oficial.',
}

function createQueryWrapper() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client }, children)
  }

  return { client, Wrapper }
}

describe('fetchCurrentTerms (SSR)', () => {
  const originalFetch = global.fetch

  beforeEach(() => {
    jest.clearAllMocks()
  })

  afterEach(() => {
    global.fetch = originalFetch
  })

  it('returns null on 404', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 404,
      ok: false,
    } as Response)

    const result = await fetchCurrentTerms('token-123', 'session-456')

    expect(result).toBeNull()
    expect(global.fetch).toHaveBeenCalledWith(
      `${config.apiUrl}/terms-of-use/current`,
      {
        headers: {
          Authorization: 'Bearer token-123',
          'X-Civitas-Session-Id': 'session-456',
          Accept: 'application/json',
        },
        cache: 'no-store',
        signal: expect.any(AbortSignal),
      },
    )
  })

  it('throws TermsStatusError(401) on 401', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 401,
      ok: false,
    } as Response)

    await expect(
      fetchCurrentTerms('token-123', 'session-456'),
    ).rejects.toMatchObject({
      name: expect.any(String),
      status: 401,
    })

    await expect(
      fetchCurrentTerms('token-123', 'session-456'),
    ).rejects.toBeInstanceOf(TermsStatusError)
  })

  it('throws TermsStatusError with parsed error code on 403 user_deactivated', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 403,
      ok: false,
      json: jest.fn().mockResolvedValue({ code: 'user_deactivated' }),
    } as unknown as Response)

    await expect(
      fetchCurrentTerms('token-123', 'session-456'),
    ).rejects.toMatchObject({
      status: 403,
      code: 'user_deactivated',
    })
  })

  it('throws TermsStatusError(502) when 200 response returns invalid JSON', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 200,
      ok: true,
      json: jest.fn().mockRejectedValue(new SyntaxError('Unexpected token')),
    } as unknown as Response)

    await expect(
      fetchCurrentTerms('token-123', 'session-456'),
    ).rejects.toMatchObject({
      status: 502,
    })
  })

  it('returns full CurrentTerms on 200 with content_markdown, content_sha256 and accepted_at', async () => {
    const payload: CurrentTerms = {
      id: 'term-uuid-1',
      version: '1.0',
      title: 'Termo de Uso e Responsabilidade do APP CIVITAS',
      subtitle:
        'CIVITAS Rio — Central de Inteligência, Vigilância e Tecnologia em Apoio à Segurança Pública',
      effective_label: 'Dezembro/2026',
      content_markdown: '## 1. Objeto\n\nConteúdo completo.',
      content_sha256:
        '8f3a9d000000000000000000000000000000000000000000000000000000abcd',
      published_at: '2026-12-01T12:00:00Z',
      accepted: true,
      accepted_at: '2026-12-04T17:32:10Z',
    }

    global.fetch = jest.fn().mockResolvedValue({
      status: 200,
      ok: true,
      json: jest.fn().mockResolvedValue(payload),
    } as unknown as Response)

    const result = await fetchCurrentTerms('token-123', 'session-456')

    expect(result).toEqual(payload)
    expect(result?.content_markdown).toBe('## 1. Objeto\n\nConteúdo completo.')
    expect(result?.content_sha256).toBe(payload.content_sha256)
    expect(result?.accepted_at).toBe('2026-12-04T17:32:10Z')
  })
})

describe('terms-of-use HTTP client (BFF)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('listTermsVersions calls GET /terms-of-use/versions and returns items', async () => {
    mockedApi.get.mockResolvedValue({ data: { items: [sampleSummary] } })

    const items = await listTermsVersions()

    expect(mockedApi.get).toHaveBeenCalledWith('/terms-of-use/versions')
    expect(items).toEqual([sampleSummary])
  })

  it('getTermsVersion calls GET /terms-of-use/versions/{id} and returns detail', async () => {
    mockedApi.get.mockResolvedValue({ data: sampleDetail })

    const detail = await getTermsVersion('version-1')

    expect(mockedApi.get).toHaveBeenCalledWith(
      '/terms-of-use/versions/version-1',
    )
    expect(detail).toEqual(sampleDetail)
  })

  it('createTermsDraft calls POST /terms-of-use/versions normalizing content_markdown', async () => {
    mockedApi.post.mockResolvedValue({ data: sampleDetail })

    const rawPayload: TermsVersionPayload = {
      version: '1.1',
      title: 'Termo CIVITAS',
      subtitle: null,
      effective_label: 'Janeiro/2027',
      change_summary: 'Ajuste na cláusula 5.3',
      content_markdown: '  ## A\u0301rea   \r\nLinha 1\t \rLinha 2  \n\n',
    }

    const created = await createTermsDraft(rawPayload)

    expect(mockedApi.post).toHaveBeenCalledWith('/terms-of-use/versions', {
      ...rawPayload,
      content_markdown: '## \u00c1rea\nLinha 1\nLinha 2',
    })
    expect(created).toEqual(sampleDetail)
  })

  it('updateTermsDraft calls PUT /terms-of-use/versions/{id} normalizing content_markdown', async () => {
    mockedApi.put.mockResolvedValue({ data: sampleDetail })

    const rawPayload: TermsVersionPayload = {
      version: '1.1',
      title: 'Termo CIVITAS',
      subtitle: 'Subtítulo',
      effective_label: 'Janeiro/2027',
      change_summary: null,
      content_markdown: '\r\n## 1. Objeto  \r\nTexto\t\n\n',
    }

    const updated = await updateTermsDraft('version-1', rawPayload)

    expect(mockedApi.put).toHaveBeenCalledWith(
      '/terms-of-use/versions/version-1',
      {
        ...rawPayload,
        content_markdown: '## 1. Objeto\nTexto',
      },
    )
    expect(updated).toEqual(sampleDetail)
  })

  it('deleteTermsDraft calls DELETE /terms-of-use/versions/{id}', async () => {
    mockedApi.delete.mockResolvedValue({ data: undefined })

    await deleteTermsDraft('version-1')

    expect(mockedApi.delete).toHaveBeenCalledWith(
      '/terms-of-use/versions/version-1',
    )
  })

  it('publishTermsVersion calls POST /terms-of-use/versions/{id}/publish', async () => {
    const published: TermsVersionDetail = {
      ...sampleDetail,
      status: 'published',
      content_sha256: 'a'.repeat(64),
      published_at: '2026-12-05T10:00:00Z',
    }
    mockedApi.post.mockResolvedValue({ data: published })

    const result = await publishTermsVersion('version-1')

    expect(mockedApi.post).toHaveBeenCalledWith(
      '/terms-of-use/versions/version-1/publish',
    )
    expect(result).toEqual(published)
  })

  it('deactivateTermsVersion calls POST /terms-of-use/versions/{id}/deactivate', async () => {
    const inactive: TermsVersionDetail = {
      ...sampleDetail,
      status: 'inactive',
      deactivated_at: '2026-12-05T11:00:00Z',
    }
    mockedApi.post.mockResolvedValue({ data: inactive })

    const result = await deactivateTermsVersion('version-1')

    expect(mockedApi.post).toHaveBeenCalledWith(
      '/terms-of-use/versions/version-1/deactivate',
    )
    expect(result).toEqual(inactive)
  })

  it('percent-encodes special characters in id across all dynamic URL functions', async () => {
    const maliciousId = '../admin/users?role=dev#frag'
    const encodedId = encodeURIComponent(maliciousId)
    const draftPayload: TermsVersionPayload = {
      version: '1.2',
      title: 'Termo',
      effective_label: 'Janeiro/2027',
      content_markdown: '## 1. Objeto',
    }

    mockedApi.get.mockResolvedValue({ data: sampleDetail })
    mockedApi.put.mockResolvedValue({ data: sampleDetail })
    mockedApi.delete.mockResolvedValue({ data: undefined })
    mockedApi.post.mockResolvedValue({ data: sampleDetail })

    await getTermsVersion(maliciousId)
    expect(mockedApi.get).toHaveBeenCalledWith(
      `/terms-of-use/versions/${encodedId}`,
    )

    await updateTermsDraft(maliciousId, draftPayload)
    expect(mockedApi.put).toHaveBeenCalledWith(
      `/terms-of-use/versions/${encodedId}`,
      draftPayload,
    )

    await deleteTermsDraft(maliciousId)
    expect(mockedApi.delete).toHaveBeenCalledWith(
      `/terms-of-use/versions/${encodedId}`,
    )

    await publishTermsVersion(maliciousId)
    expect(mockedApi.post).toHaveBeenCalledWith(
      `/terms-of-use/versions/${encodedId}/publish`,
    )

    await deactivateTermsVersion(maliciousId)
    expect(mockedApi.post).toHaveBeenCalledWith(
      `/terms-of-use/versions/${encodedId}/deactivate`,
    )
  })
})

describe('useTermsVersions TanStack Query hooks', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('useTermsVersions and useTermsVersion query lists and details', async () => {
    mockedApi.get
      .mockResolvedValueOnce({ data: { items: [sampleSummary] } })
      .mockResolvedValueOnce({ data: sampleDetail })

    const { Wrapper } = createQueryWrapper()

    const listHook = renderHook(() => useTermsVersions(), { wrapper: Wrapper })
    await waitFor(() => expect(listHook.result.current.isSuccess).toBe(true))
    expect(listHook.result.current.data).toEqual([sampleSummary])

    const detailHook = renderHook(() => useTermsVersion('version-1', true), {
      wrapper: Wrapper,
    })
    await waitFor(() => expect(detailHook.result.current.isSuccess).toBe(true))
    expect(detailHook.result.current.data).toEqual(sampleDetail)

    const disabledHook = renderHook(() => useTermsVersion('version-1', false), {
      wrapper: Wrapper,
    })
    expect(disabledHook.result.current.fetchStatus).toBe('idle')
  })

  it('invalidates TERMS_VERSIONS_QUERY_KEY on create, update, delete, and deactivate', async () => {
    mockedApi.post.mockResolvedValue({ data: sampleDetail })
    mockedApi.put.mockResolvedValue({ data: sampleDetail })
    mockedApi.delete.mockResolvedValue({ data: undefined })

    const { client, Wrapper } = createQueryWrapper()
    const invalidateSpy = jest.spyOn(client, 'invalidateQueries')
    const setQueryDataSpy = jest.spyOn(client, 'setQueryData')

    const createHook = renderHook(() => useCreateTermsDraft(), {
      wrapper: Wrapper,
    })
    await act(async () => {
      await createHook.result.current.mutateAsync({
        version: '1.1',
        title: 'Termo',
        effective_label: 'Janeiro/2027',
        content_markdown: '## 1. Objeto',
      })
    })
    expect(setQueryDataSpy).toHaveBeenCalledWith(
      [...TERMS_VERSIONS_QUERY_KEY, sampleDetail.id],
      sampleDetail,
    )
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: TERMS_VERSIONS_QUERY_KEY,
      exact: true,
    })
    expect(
      client.getQueryData([...TERMS_VERSIONS_QUERY_KEY, sampleDetail.id]),
    ).toEqual(sampleDetail)
    expect(
      client.getQueryState([...TERMS_VERSIONS_QUERY_KEY, sampleDetail.id])
        ?.isInvalidated,
    ).toBe(false)

    mockedApi.get.mockClear()
    const cachedDetailHook = renderHook(
      () => useTermsVersion(sampleDetail.id),
      { wrapper: Wrapper },
    )
    expect(cachedDetailHook.result.current.data).toEqual(sampleDetail)
    expect(cachedDetailHook.result.current.isLoading).toBe(false)
    expect(mockedApi.get).not.toHaveBeenCalled()

    invalidateSpy.mockClear()

    const updateHook = renderHook(() => useUpdateTermsDraft(), {
      wrapper: Wrapper,
    })
    await act(async () => {
      await updateHook.result.current.mutateAsync({
        id: 'version-1',
        payload: {
          version: '1.1',
          title: 'Termo atualizado',
          effective_label: 'Janeiro/2027',
          content_markdown: '## 1. Objeto',
        },
      })
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: TERMS_VERSIONS_QUERY_KEY,
      exact: true,
    })

    invalidateSpy.mockClear()

    const deleteHook = renderHook(() => useDeleteTermsDraft(), {
      wrapper: Wrapper,
    })
    await act(async () => {
      await deleteHook.result.current.mutateAsync('version-1')
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: TERMS_VERSIONS_QUERY_KEY,
      exact: true,
    })

    invalidateSpy.mockClear()

    const deactivateHook = renderHook(() => useDeactivateTermsVersion(), {
      wrapper: Wrapper,
    })
    await act(async () => {
      await deactivateHook.result.current.mutateAsync('version-1')
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: TERMS_VERSIONS_QUERY_KEY,
    })
  })

  it('does NOT invalidate TERMS_VERSIONS_QUERY_KEY on publish success', async () => {
    mockedApi.post.mockResolvedValue({
      data: { ...sampleDetail, status: 'published' },
    })

    const { client, Wrapper } = createQueryWrapper()
    const invalidateSpy = jest.spyOn(client, 'invalidateQueries')

    const publishHook = renderHook(() => usePublishTermsVersion(), {
      wrapper: Wrapper,
    })
    await act(async () => {
      await publishHook.result.current.mutateAsync('version-1')
    })

    expect(invalidateSpy).not.toHaveBeenCalled()
  })
})
