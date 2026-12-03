'use client'

import { type SetStateAction } from 'react'

import { DatePicker } from '@/components/ui/date-picker'
import { cn } from '@/lib/utils'
import {
  applyRadarSearchEnd,
  applyRadarSearchStart,
  RADAR_SEARCH_MIN_DATE,
  radarSearchEndLimit,
  type RadarSearchPeriod,
} from '@/utils/radar-search-period'

type Props = {
  start: Date | undefined
  end: Date | undefined
  onChange: (period: RadarSearchPeriod) => void
  disabled?: boolean
  className?: string
  triggerClassName?: string
  popoverContentClassName?: string
  timePickerContentClassName?: string
}

function resolve(
  value: SetStateAction<Date | undefined>,
  previous: Date | undefined,
) {
  return typeof value === 'function' ? value(previous) : value
}

/**
 * Período do serviço de busca por radar: até 5 horas, sem datas futuras. O "até" só deixa
 * habilitados os dias e horários entre o início e o início + 5 horas (e nunca depois de agora).
 */
export function RadarSearchPeriodPicker({
  start,
  end,
  onChange,
  disabled = false,
  className,
  triggerClassName,
  popoverContentClassName,
  timePickerContentClassName,
}: Props) {
  const now = new Date()
  const endLimit = radarSearchEndLimit(start, now)

  return (
    <div
      className={cn('grid w-full grid-cols-1 gap-3 md:grid-cols-2', className)}
    >
      <DatePicker
        type="datetime-local"
        className={triggerClassName}
        value={start}
        onChange={(value) =>
          onChange(
            applyRadarSearchStart({ start, end }, resolve(value, start), now),
          )
        }
        fromDate={RADAR_SEARCH_MIN_DATE}
        toDate={now}
        timePickerDisableFuture={false}
        timePickerMinDateTime={RADAR_SEARCH_MIN_DATE}
        timePickerMaxDateTime={now}
        disabled={disabled}
        placeholder="Início"
        popoverContentClassName={popoverContentClassName}
        timePickerContentClassName={timePickerContentClassName}
      />
      <DatePicker
        type="datetime-local"
        className={triggerClassName}
        value={end}
        onChange={(value) =>
          onChange(
            applyRadarSearchEnd({ start, end }, resolve(value, end), now),
          )
        }
        fromDate={start ?? RADAR_SEARCH_MIN_DATE}
        toDate={endLimit}
        timePickerDisableFuture={false}
        timePickerMinDateTime={start ?? RADAR_SEARCH_MIN_DATE}
        timePickerMaxDateTime={endLimit}
        disabled={disabled}
        placeholder="Fim"
        popoverContentClassName={popoverContentClassName}
        timePickerContentClassName={timePickerContentClassName}
      />
    </div>
  )
}

function isoToDate(iso: string | null | undefined): Date | undefined {
  if (!iso?.trim()) return undefined
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? undefined : date
}

/** Mesmo componente para os formulários de demanda, que guardam o período como texto ISO. */
export function RadarSearchPeriodPickerIso({
  periodStart,
  periodEnd,
  onChange,
  ...rest
}: {
  periodStart: string | null | undefined
  periodEnd: string | null | undefined
  onChange: (next: {
    period_start: string | null
    period_end: string | null
  }) => void
} & Omit<Props, 'start' | 'end' | 'onChange'>) {
  return (
    <RadarSearchPeriodPicker
      {...rest}
      start={isoToDate(periodStart)}
      end={isoToDate(periodEnd)}
      onChange={({ start, end }) =>
        onChange({
          period_start: start ? start.toISOString() : null,
          period_end: end ? end.toISOString() : null,
        })
      }
    />
  )
}
