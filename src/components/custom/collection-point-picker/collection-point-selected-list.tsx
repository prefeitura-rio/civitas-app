'use client'

import { useCollectionPoints } from '@/hooks/useQueries/useCollectionPoints'

import { buildPointMeta } from './collection-point-picker-utils'

export function CollectionPointSelectedList({ ids }: { ids: string[] }) {
  const { data: points, isPending } = useCollectionPoints()
  if (ids.length === 0) return null

  const byId = new Map((points ?? []).map((point) => [point.cetRioCode, point]))

  return (
    <ul
      aria-label="Equipamentos selecionados"
      className="max-h-60 divide-y divide-border overflow-y-auto rounded-md border border-border text-xs"
    >
      {ids.map((id) => {
        const point = byId.get(id)
        const meta = buildPointMeta(point).join(' · ')
        return (
          <li key={id} className="flex gap-3 px-3 py-2">
            <span className="shrink-0 font-mono text-foreground">{id}</span>
            <span className="min-w-0">
              {point ? (
                <>
                  <span className="block text-foreground">
                    {point.location ?? '—'}
                  </span>
                  {meta ? (
                    <span className="block text-muted-foreground">{meta}</span>
                  ) : null}
                </>
              ) : (
                <span className="text-muted-foreground">
                  {isPending
                    ? 'Carregando…'
                    : 'Não encontrado na lista de pontos de coleta'}
                </span>
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
