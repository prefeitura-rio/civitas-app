'use client'

import { useQueryClient } from '@tanstack/react-query'
import { CloudOff, X } from 'lucide-react'
import { useSyncExternalStore } from 'react'

import {
  dismissApiOutageBanner,
  getApiOutageServerSnapshot,
  getApiOutageSnapshot,
  subscribeApiOutage,
} from '@/lib/api-outage-store'

export function ApiOutageBanner(): JSX.Element | null {
  const queryClient = useQueryClient()
  const snapshot = useSyncExternalStore(
    subscribeApiOutage,
    getApiOutageSnapshot,
    getApiOutageServerSnapshot,
  )

  if (!snapshot.isOutageActive || snapshot.isDismissed) {
    return null
  }

  return (
    <div
      role="status"
      aria-live="polite"
      style={{ top: 'var(--impersonation-bar-height, 0px)' }}
      className="fixed left-14 right-0 z-50 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-amber-500/30 bg-[#1f1911]/95 px-4 py-2 text-xs text-amber-200 shadow-md backdrop-blur-sm"
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <CloudOff
          className="size-4 shrink-0 text-amber-400"
          aria-hidden="true"
        />
        <span className="min-w-0 leading-snug">
          Instabilidade temporária na conexão com o servidor. Alguns dados podem
          não carregar agora.
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => {
            queryClient.invalidateQueries()
          }}
          className="rounded-md border border-amber-500/35 bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70"
        >
          Atualizar
        </button>
        <button
          type="button"
          onClick={dismissApiOutageBanner}
          aria-label="Fechar aviso"
          className="inline-flex size-6 items-center justify-center rounded-md text-amber-300/80 transition-colors hover:bg-amber-500/15 hover:text-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
