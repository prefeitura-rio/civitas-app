'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useMemo } from 'react'

import { parsePageSize } from '@/utils/pagination'

const DEFAULT_PAGE = 1

function parsePage(value: string | null): number {
  const n = Number(value)
  if (!Number.isFinite(n) || n < 1) return DEFAULT_PAGE
  return Math.floor(n)
}

export function useRespondidosSearchParams() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const page = parsePage(searchParams.get('page'))
  const size = parsePageSize(searchParams.get('size'))

  const formattedSearchParams = useMemo(() => ({ page, size }), [page, size])

  const queryKey = useMemo(
    () => ['emails-respondidos', formattedSearchParams],
    [formattedSearchParams],
  )

  const handlePaginate = useCallback(
    (nextPage: number) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set('page', String(nextPage))
      params.set('size', String(size))
      router.push(`${pathname}?${params.toString()}`)
    },
    [pathname, router, searchParams, size],
  )

  return {
    formattedSearchParams,
    queryKey,
    handlePaginate,
  }
}
