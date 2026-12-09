import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react'
import React from 'react'

import { ApiOutageBanner } from '@/components/custom/api-outage-banner'
import {
  reportApiOutage,
  reportApiRecovered,
  resetApiOutageStore,
} from '@/lib/api-outage-store'

function renderBanner(queryClient = new QueryClient()) {
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <ApiOutageBanner />
      </QueryClientProvider>,
    ),
  }
}

describe('ApiOutageBanner', () => {
  beforeEach(() => {
    resetApiOutageStore()
    if (jest.isMockFunction(console.error)) {
      ;(console.error as jest.Mock).mockClear()
    }
  })

  afterEach(() => {
    resetApiOutageStore()
    if (jest.isMockFunction(console.error)) {
      expect(console.error).not.toHaveBeenCalled()
    }
  })

  it('renders nothing when API is healthy', () => {
    const { container } = renderBanner()

    expect(container).toBeEmptyDOMElement()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('appears after reportApiOutage() with approved copy, Atualizar button, and Fechar aviso button', () => {
    renderBanner()

    act(() => {
      reportApiOutage()
    })

    const status = screen.getByRole('status')
    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(status).toHaveTextContent(
      'Instabilidade temporária na conexão com o servidor. Alguns dados podem não carregar agora.',
    )
    expect(
      screen.queryByText(/sua sessão continua ativa/i),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Atualizar' })).toHaveAttribute(
      'type',
      'button',
    )
    expect(
      screen.getByRole('button', { name: 'Fechar aviso' }),
    ).toHaveAttribute('type', 'button')
  })

  it('invalidates TanStack Query queries when clicking "Atualizar"', () => {
    const queryClient = new QueryClient()
    const invalidateSpy = jest
      .spyOn(queryClient, 'invalidateQueries')
      .mockResolvedValue(undefined)

    renderBanner(queryClient)

    act(() => {
      reportApiOutage()
    })

    fireEvent.click(screen.getByRole('button', { name: 'Atualizar' }))

    expect(invalidateSpy).toHaveBeenCalledTimes(1)
  })

  it('hides when clicking "Fechar aviso" and stays hidden on repeated outages until recovery', () => {
    renderBanner()

    act(() => {
      reportApiOutage()
    })
    expect(screen.getByRole('status')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Fechar aviso' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    act(() => {
      reportApiOutage()
    })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    act(() => {
      reportApiRecovered()
    })
    act(() => {
      reportApiOutage()
    })
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('hides automatically when reportApiRecovered() is called', () => {
    renderBanner()

    act(() => {
      reportApiOutage()
    })
    expect(screen.getByRole('status')).toBeInTheDocument()

    act(() => {
      reportApiRecovered()
    })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
