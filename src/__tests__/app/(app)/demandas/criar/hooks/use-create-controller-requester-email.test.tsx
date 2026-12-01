import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { AxiosHeaders, type AxiosResponse } from 'axios'
import type { ReactNode } from 'react'

import { useTicketCreateController } from '@/app/(app)/demandas/criar/hooks/use-create-controller'
import { getTicketNatures } from '@/http/get-ticket-natures/get-ticket-natures'
import { getTeamsList } from '@/http/teams/get-teams'
import { getTicketTypes } from '@/http/ticket-types/get-ticket.types'

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }))
jest.mock('@/http/get-ticket-natures/get-ticket-natures', () => ({
  getTicketNatures: jest.fn(),
}))
jest.mock('@/http/teams/get-teams', () => ({ getTeamsList: jest.fn() }))
jest.mock('@/http/ticket-types/get-ticket.types', () => ({
  getTicketTypes: jest.fn(),
}))

function axiosResponse<T>(data: T): AxiosResponse<T> {
  return {
    data,
    status: 200,
    statusText: 'OK',
    headers: new AxiosHeaders(),
    config: { headers: new AxiosHeaders() },
  }
}

async function renderController() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  const view = renderHook(() => useTicketCreateController(), { wrapper })
  await waitFor(() => expect(view.result.current.ticketTypes).toHaveLength(2))
  return view
}

async function emailErrorWith(
  result: Awaited<ReturnType<typeof renderController>>['result'],
  values: { ticketTypeId: string; linkedTicketId?: string },
) {
  act(() => {
    result.current.setValue('ticket_type_id', values.ticketTypeId)
    result.current.setValue('linked_ticket_id', values.linkedTicketId ?? null)
    result.current.setValue('requester.email', '')
  })
  await act(async () => {
    await result.current.trigger('requester.email')
  })
  return result.current.errors.requester?.email?.message
}

beforeEach(() => {
  jest.mocked(getTicketTypes).mockResolvedValue(
    axiosResponse([
      { id: 'lp', name: 'Levantamento Prévio' },
      { id: 'conv', name: 'Convencional' },
    ]),
  )
  jest.mocked(getTicketNatures).mockResolvedValue(axiosResponse([]))
  jest.mocked(getTeamsList).mockResolvedValue(axiosResponse([]))
})

it('levantamento prévio novo aceita requisitante sem e-mail', async () => {
  const { result } = await renderController()

  expect(await emailErrorWith(result, { ticketTypeId: 'lp' })).toBeUndefined()
  expect(result.current.requesterEmailRequired).toBe(false)
})

it('demanda convencional exige o e-mail do requisitante', async () => {
  const { result } = await renderController()

  expect(await emailErrorWith(result, { ticketTypeId: 'conv' })).toBe(
    'Campo obrigatório',
  )
  expect(result.current.requesterEmailRequired).toBe(true)
})

it('converter um levantamento prévio exige o e-mail do requisitante', async () => {
  const { result } = await renderController()

  expect(
    await emailErrorWith(result, {
      ticketTypeId: 'lp',
      linkedTicketId: 't1',
    }),
  ).toBe('Campo obrigatório')
  expect(result.current.requesterEmailRequired).toBe(true)
})

it('validação do formulário aponta os campos de correspondência e de imprensa', async () => {
  const { result } = await renderController()

  act(() => {
    result.current.setValue('ticket_type_id', 'lp')
    result.current.setValue('has_correspondence_address', true)
    result.current.setValue('has_press_alias', true)
  })
  await act(async () => {
    await result.current.trigger()
  })

  expect(result.current.errors.correspondence_street?.message).toBe(
    'Campo obrigatório',
  )
  expect(result.current.errors.press_alias?.message).toBe(
    'Informe o apelido ou o link da matéria',
  )
})

it('erro condicional fora do requisitante não marca o requisitante como inválido', async () => {
  const { result } = await renderController()

  act(() => {
    result.current.setValue('ticket_type_id', 'lp')
    result.current.setValue('requester.name', 'Agente')
    result.current.setValue('requester.phone', '21999999999')
    result.current.setValue('has_correspondence_address', true)
  })
  await act(async () => {
    await result.current.trigger()
  })

  expect(result.current.errors.correspondence_street).toBeDefined()
  expect(result.current.errors.requester).toBeUndefined()
})

it.failing(
  'demanda convencional salva busca por radar sem período e equipamento (exigidos só ao concluir)',
  async () => {
    const { result } = await renderController()

    act(() => {
      result.current.setValue('ticket_type_id', 'conv')
      result.current.setValue('radar_search', [
        {
          period_start: null,
          period_end: null,
          plate: null,
          collection_point_ids: [],
          orientation: null,
        },
      ])
    })
    await act(async () => {
      await result.current.trigger()
    })

    expect(result.current.errors.radar_search).toBeUndefined()
  },
)
