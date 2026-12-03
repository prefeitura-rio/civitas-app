// Mesma regra do serviço "Busca por Radar" das demandas na API (app/modules/tickets/domain/radar_search.py).
export const RADAR_SEARCH_MAX_HOURS = 5
export const RADAR_SEARCH_MAX_PERIOD_MS =
  RADAR_SEARCH_MAX_HOURS * 60 * 60 * 1000
export const RADAR_SEARCH_MIN_DATE = new Date(2024, 5, 1)

export const RADAR_SEARCH_END_BEFORE_START_MESSAGE =
  'A data/hora de fim deve ser posterior à data/hora de início'
export const RADAR_SEARCH_MAX_PERIOD_MESSAGE = `O intervalo máximo permitido é de ${RADAR_SEARCH_MAX_HOURS} horas`
export const RADAR_SEARCH_MIN_DATE_MESSAGE =
  'O período deve começar a partir de 01/06/2024'

export function radarSearchPeriodError(
  start: Date | null | undefined,
  end: Date | null | undefined,
): string | null {
  if (!start || !end) return null
  if (end.getTime() <= start.getTime())
    return RADAR_SEARCH_END_BEFORE_START_MESSAGE
  if (end.getTime() - start.getTime() > RADAR_SEARCH_MAX_PERIOD_MS)
    return RADAR_SEARCH_MAX_PERIOD_MESSAGE
  if (start < RADAR_SEARCH_MIN_DATE) return RADAR_SEARCH_MIN_DATE_MESSAGE
  return null
}

export type RadarSearchPeriod = {
  start: Date | undefined
  end: Date | undefined
}

function floorToMinute(date: Date): Date {
  const result = new Date(date)
  result.setSeconds(0, 0)
  return result
}

function clampDate(date: Date, min: Date, max: Date): Date {
  if (date.getTime() < min.getTime()) return min
  if (date.getTime() > max.getTime()) return max
  return date
}

/** Período pré-selecionado de um serviço novo: das últimas 5 horas até agora. */
export function defaultRadarSearchPeriod(now: Date = new Date()): {
  start: Date
  end: Date
} {
  const end = floorToMinute(now)
  return { start: new Date(end.getTime() - RADAR_SEARCH_MAX_PERIOD_MS), end }
}

/** Maior "até" possível: 5 horas depois do início, sem passar de agora. */
export function radarSearchEndLimit(
  start: Date | undefined,
  now: Date = new Date(),
): Date {
  if (!start) return now
  return new Date(
    Math.min(start.getTime() + RADAR_SEARCH_MAX_PERIOD_MS, now.getTime()),
  )
}

/** Trocar o "de" mantém o "até" quando ainda cabe nas 5 horas; senão leva o "até" ao limite. */
export function applyRadarSearchStart(
  period: RadarSearchPeriod,
  nextStart: Date | undefined,
  now: Date = new Date(),
): RadarSearchPeriod {
  if (!nextStart) return { start: undefined, end: period.end }
  const start = clampDate(nextStart, RADAR_SEARCH_MIN_DATE, now)
  const limit = radarSearchEndLimit(start, now)
  const keepEnd =
    period.end &&
    period.end.getTime() >= start.getTime() &&
    period.end.getTime() <= limit.getTime()
  return { start, end: keepEnd ? period.end : limit }
}

/** O "até" nunca sai de [início, início + 5 horas] nem passa de agora. */
export function applyRadarSearchEnd(
  period: RadarSearchPeriod,
  nextEnd: Date | undefined,
  now: Date = new Date(),
): RadarSearchPeriod {
  if (!nextEnd) return { start: period.start, end: undefined }
  const min = period.start ?? RADAR_SEARCH_MIN_DATE
  const max = radarSearchEndLimit(period.start, now)
  return { start: period.start, end: clampDate(nextEnd, min, max) }
}
