import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo } from 'react'
import { useForm } from 'react-hook-form'

import {
  type RadarSearchFormData,
  radarSearchSchema,
} from '@/app/(app)/veiculos/components/validationSchemas'
import type { CollectionPoint } from '@/models/entities'
import {
  RADAR_SEARCH_MAX_PERIOD_MS as FIVE_HOURS_MS,
  RADAR_SEARCH_MIN_DATE as MIN_DATE,
} from '@/utils/radar-search-period'
import { toQueryParams } from '@/utils/to-query-params'

import { useRadarSync } from './useRadarSync'
import { useTimeValidation } from './useTimeValidation'

const MAX_DATE = new Date()

interface UseRadarSearchFormProps {
  selectedObjects: CollectionPoint[]
  radars: CollectionPoint[] | undefined
  formattedSearchParams: {
    radarIds: string[]
    date?: { from: string; to: string }
    plate?: string
  } | null
}

export function useRadarSearchForm({
  selectedObjects,
  radars,
  formattedSearchParams,
}: UseRadarSearchFormProps) {
  const router = useRouter()

  const defaultValues = useMemo(() => {
    const now = new Date()
    const nowRounded = new Date(now.setSeconds(0, 0))
    const fiveHoursAgo = new Date(nowRounded.getTime() - FIVE_HOURS_MS)

    return {
      startDate: formattedSearchParams?.date?.from
        ? new Date(formattedSearchParams.date.from)
        : fiveHoursAgo,
      endDate: formattedSearchParams?.date?.to
        ? new Date(formattedSearchParams.date.to)
        : nowRounded,
      plate: formattedSearchParams?.plate || '',
      radarIds: formattedSearchParams?.radarIds || [],
    }
  }, [formattedSearchParams])

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { isSubmitting, errors },
  } = useForm<RadarSearchFormData>({
    resolver: zodResolver(radarSearchSchema),
    defaultValues,
  })

  const startDate = watch('startDate')
  const endDate = watch('endDate')

  const timeValidation = useTimeValidation(startDate, endDate)

  useRadarSync({
    selectedObjects,
    radars,
    formattedSearchParams,
    setValue: setValue as (name: string, value: string[]) => void,
  })

  useEffect(() => {
    if (startDate) {
      const newEndDate = new Date(startDate.getTime() + FIVE_HOURS_MS)
      setValue('endDate', newEndDate)
    }
  }, [startDate, setValue])

  const handleFormSubmit = useCallback(
    (data: RadarSearchFormData) => {
      const queryData = {
        startDate: data.startDate,
        endDate: data.endDate,
        plate: data.plate,
        radarIds: data.radarIds,
      }

      const query = toQueryParams(queryData)
      const url = `/veiculos/busca-por-radar/resultado?${query.toString()}`
      router.push(url)
    },
    [router],
  )

  return {
    control,
    handleSubmit: handleSubmit(handleFormSubmit),
    isSubmitting,
    errors,
    timeValidation,
    MIN_DATE,
    MAX_DATE,
  }
}
