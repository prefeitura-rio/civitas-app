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
