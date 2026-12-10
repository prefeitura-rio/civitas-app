import { act, fireEvent, render, screen } from '@testing-library/react'
import React from 'react'

import { ServiceUnavailableScreen } from '@/components/custom/service-unavailable-screen'

const mockRefresh = jest.fn()

jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}))

jest.mock('next/image', () => ({
  __esModule: true,
  default: ({
    src,
    alt,
    ...props
  }: Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
    src: string | { src: string }
  }) => {
    const resolvedSrc = typeof src === 'string' ? src : src.src
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={resolvedSrc} alt={alt} {...props} />
  },
}))

function setDocumentHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', {
    configurable: true,
    get: () => hidden,
  })
}

describe('ServiceUnavailableScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    setDocumentHidden(false)
    if (jest.isMockFunction(console.error)) {
      ;(console.error as jest.Mock).mockClear()
    }
  })

  afterEach(() => {
    jest.useRealTimers()
    delete (document as unknown as Record<string, unknown>).hidden
    if (jest.isMockFunction(console.error)) {
      expect(console.error).not.toHaveBeenCalled()
    }
  })

  it('renders heading, reassurance copy, retry button, logo, footer, and initial 10s countdown', () => {
    jest.useFakeTimers()

    render(<ServiceUnavailableScreen />)

    expect(
      screen.getByRole('img', { name: 'Logo Prefeitura Rio' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Serviço temporariamente indisponível',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        /Estamos trabalhando para que tudo volte ao normal o mais rápido possível\./,
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/A CIVITAS está passando por uma breve instabilidade\./),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Tentar novamente' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Tentando reconectar automaticamente em 10s...'),
    ).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Serviço temporariamente indisponível. Reconexão automática ativada.',
    )
    expect(
      screen.getByText('Copyright © CIVITAS Rio 2026'),
    ).toBeInTheDocument()
  })

  it('calls router.refresh() when clicking "Tentar novamente" and announces retry milestone', () => {
    jest.useFakeTimers()

    render(<ServiceUnavailableScreen />)

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(mockRefresh).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toHaveTextContent(
      'Tentando reconectar ao servidor (tentativa 1).',
    )
  })

  it('auto-reconnects following [10, 15, 30]s schedule, stays capped at 30s, and keeps aria-live quiet on per-second ticks', () => {
    jest.useFakeTimers()

    render(<ServiceUnavailableScreen />)

    act(() => {
      jest.advanceTimersByTime(9_000)
    })
    expect(mockRefresh).not.toHaveBeenCalled()
    expect(
      screen.getByText('Tentando reconectar automaticamente em 1s...'),
    ).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Serviço temporariamente indisponível. Reconexão automática ativada.',
    )

    act(() => {
      jest.advanceTimersByTime(1_000)
    })
    expect(mockRefresh).toHaveBeenCalledTimes(1)
    expect(
      screen.getByText('Tentando reconectar automaticamente em 15s...'),
    ).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Tentando reconectar ao servidor (tentativa 1).',
    )

    act(() => {
      jest.advanceTimersByTime(15_000)
    })
    expect(mockRefresh).toHaveBeenCalledTimes(2)
    expect(
      screen.getByText('Tentando reconectar automaticamente em 30s...'),
    ).toBeInTheDocument()

    act(() => {
      jest.advanceTimersByTime(30_000)
    })
    expect(mockRefresh).toHaveBeenCalledTimes(3)
    expect(
      screen.getByText('Tentando reconectar automaticamente em 30s...'),
    ).toBeInTheDocument()

    act(() => {
      jest.advanceTimersByTime(30_000)
    })
    expect(mockRefresh).toHaveBeenCalledTimes(4)
    expect(
      screen.getByText('Tentando reconectar automaticamente em 30s...'),
    ).toBeInTheDocument()
  })

  it('pauses countdown while document.hidden is true and resumes on visibilitychange', () => {
    jest.useFakeTimers()

    render(<ServiceUnavailableScreen />)

    act(() => {
      jest.advanceTimersByTime(3_000)
    })
    expect(
      screen.getByText('Tentando reconectar automaticamente em 7s...'),
    ).toBeInTheDocument()

    setDocumentHidden(true)
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    act(() => {
      jest.advanceTimersByTime(15_000)
    })
    expect(mockRefresh).not.toHaveBeenCalled()
    expect(
      screen.getByText('Tentando reconectar automaticamente em 7s...'),
    ).toBeInTheDocument()

    setDocumentHidden(false)
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    act(() => {
      jest.advanceTimersByTime(6_000)
    })
    expect(mockRefresh).not.toHaveBeenCalled()
    expect(
      screen.getByText('Tentando reconectar automaticamente em 1s...'),
    ).toBeInTheDocument()

    act(() => {
      jest.advanceTimersByTime(1_000)
    })
    expect(mockRefresh).toHaveBeenCalledTimes(1)
    expect(
      screen.getByText('Tentando reconectar automaticamente em 15s...'),
    ).toBeInTheDocument()
  })

  it('starts paused when document.hidden is true on mount and resumes on visibilitychange', () => {
    jest.useFakeTimers()
    setDocumentHidden(true)

    render(<ServiceUnavailableScreen />)

    act(() => {
      jest.advanceTimersByTime(15_000)
    })
    expect(mockRefresh).not.toHaveBeenCalled()
    expect(
      screen.getByText('Tentando reconectar automaticamente em 10s...'),
    ).toBeInTheDocument()

    setDocumentHidden(false)
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    act(() => {
      jest.advanceTimersByTime(10_000)
    })
    expect(mockRefresh).toHaveBeenCalledTimes(1)
    expect(
      screen.getByText('Tentando reconectar automaticamente em 15s...'),
    ).toBeInTheDocument()
  })

  it('resets countdown and restarts timer on manual retry without firing double refreshes', () => {
    jest.useFakeTimers()

    render(<ServiceUnavailableScreen />)

    act(() => {
      jest.advanceTimersByTime(9_500)
    })
    expect(
      screen.getByText('Tentando reconectar automaticamente em 1s...'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(mockRefresh).toHaveBeenCalledTimes(1)
    expect(
      screen.getByText('Tentando reconectar automaticamente em 10s...'),
    ).toBeInTheDocument()

    act(() => {
      jest.advanceTimersByTime(1_000)
    })
    expect(mockRefresh).toHaveBeenCalledTimes(1)
    expect(
      screen.getByText('Tentando reconectar automaticamente em 9s...'),
    ).toBeInTheDocument()

    act(() => {
      jest.advanceTimersByTime(9_000)
    })
    expect(mockRefresh).toHaveBeenCalledTimes(2)
    expect(
      screen.getByText('Tentando reconectar automaticamente em 15s...'),
    ).toBeInTheDocument()
  })

  it('clears timer on unmount so no refresh fires after unmounting', () => {
    jest.useFakeTimers()

    const { unmount } = render(<ServiceUnavailableScreen />)
    unmount()

    act(() => {
      jest.advanceTimersByTime(20_000)
    })
    expect(mockRefresh).not.toHaveBeenCalled()
  })
})
