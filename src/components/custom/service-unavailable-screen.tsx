'use client'

import { CloudOff, RefreshCw } from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'

import logoPrefeituraCivitas from '@/assets/pref-civitas-horizontal-03-bco-cor-SB.png'
import { Button } from '@/components/ui/button'

const RETRY_SCHEDULE_SECONDS = [10, 15, 30] as const
const TICK_INTERVAL_MS = 1000

export function ServiceUnavailableScreen(): JSX.Element {
  const router = useRouter()
  const routerRef = useRef(router)
  const scheduleIndexRef = useRef(0)
  const secondsLeftRef = useRef<number>(RETRY_SCHEDULE_SECONDS[0])
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [secondsLeft, setSecondsLeft] = useState<number>(
    RETRY_SCHEDULE_SECONDS[0],
  )

  useEffect(() => {
    routerRef.current = router
  }, [router])

  const clearCountdownTimer = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }, [])

  const startCountdownTimer = useCallback(() => {
    clearCountdownTimer()
    if (typeof document !== 'undefined' && document.hidden) {
      return
    }

    intervalRef.current = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) {
        return
      }

      const nextSeconds = secondsLeftRef.current - 1
      if (nextSeconds <= 0) {
        const nextIndex = Math.min(
          scheduleIndexRef.current + 1,
          RETRY_SCHEDULE_SECONDS.length - 1,
        )
        scheduleIndexRef.current = nextIndex
        const nextDuration = RETRY_SCHEDULE_SECONDS[nextIndex]
        secondsLeftRef.current = nextDuration
        setSecondsLeft(nextDuration)
        routerRef.current.refresh()
        return
      }

      secondsLeftRef.current = nextSeconds
      setSecondsLeft(nextSeconds)
    }, TICK_INTERVAL_MS)
  }, [clearCountdownTimer])

  useEffect(() => {
    startCountdownTimer()

    const handleVisibilityChange = () => {
      if (document.hidden) {
        clearCountdownTimer()
        return
      }
      startCountdownTimer()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      clearCountdownTimer()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [clearCountdownTimer, startCountdownTimer])

  const handleRetry = useCallback(() => {
    const resetSeconds = RETRY_SCHEDULE_SECONDS[scheduleIndexRef.current]
    secondsLeftRef.current = resetSeconds
    setSecondsLeft(resetSeconds)
    startCountdownTimer()
    routerRef.current.refresh()
  }, [startCountdownTimer])

  return (
    <div className="flex min-h-screen w-full flex-col bg-background px-4 py-4 text-foreground">
      <header className="flex h-10 w-full items-center justify-start">
        <Image
          src={logoPrefeituraCivitas}
          alt="Logo Prefeitura Rio"
          className="h-10 w-auto"
        />
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4 py-8 text-center">
        <div
          className="mb-6 flex size-16 items-center justify-center rounded-full border border-primary/25 bg-primary/10 text-primary"
          aria-hidden="true"
        >
          <CloudOff className="size-7" aria-hidden="true" />
        </div>

        <h1 className="text-balance text-2xl font-semibold tracking-tight">
          Serviço temporariamente indisponível
        </h1>

        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
          A CIVITAS está passando por uma breve instabilidade.{' '}
          <strong className="font-semibold text-foreground">
            Sua sessão continua ativa
          </strong>{' '}
          — você não precisará fazer login novamente.
        </p>

        <Button type="button" onClick={handleRetry} className="mt-6 gap-2">
          <RefreshCw className="size-4" aria-hidden="true" />
          Tentar novamente
        </Button>

        <div
          role="status"
          aria-live="polite"
          className="mt-5 flex items-center justify-center gap-2 text-xs tabular-nums text-muted-foreground"
        >
          <span
            className="size-2 animate-pulse rounded-full bg-primary motion-reduce:animate-none"
            aria-hidden="true"
          />
          <span>Tentando reconectar automaticamente em {secondsLeft}s...</span>
        </div>
      </main>

      <footer className="py-2 text-center text-xs text-muted-foreground">
        Copyright © CIVITAS Rio 2026
      </footer>
    </div>
  )
}
