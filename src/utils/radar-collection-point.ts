// Mesma normalização da API (ServiceRadarSearchIn): só dígitos, no máximo 7, completado com zeros à esquerda.
export const RADAR_COLLECTION_POINT_LENGTH = 7

export function normalizeRadarCollectionPointCode(value: string): string {
  const digits = value
    .replace(/\D/g, '')
    .slice(0, RADAR_COLLECTION_POINT_LENGTH)
  return digits === ''
    ? ''
    : digits.padStart(RADAR_COLLECTION_POINT_LENGTH, '0')
}

export function unknownRadarCollectionPointMessage(code: string): string {
  return `Equipamento ${code} não encontrado na lista de pontos de coleta.`
}

/**
 * Retorna a mensagem de erro quando o código digitado não existe na lista oficial.
 * Não acusa nada enquanto a lista não carregou (ou falhou).
 */
export function radarCollectionPointError(
  value: string,
  knownCodes: ReadonlySet<string> | null,
  savedCodes: readonly string[] = [],
): string | null {
  if (!knownCodes) return null
  const code = normalizeRadarCollectionPointCode(value)
  if (code === '') return null
  if (knownCodes.has(code)) return null
  if (
    savedCodes.some(
      (saved) => normalizeRadarCollectionPointCode(saved) === code,
    )
  )
    return null
  return unknownRadarCollectionPointMessage(code)
}

type CollectionPointLike = {
  cetRioCode: string
  location?: string | null
  district?: string | null
  direction?: string | null
}

export const RADAR_COLLECTION_POINT_RESULT_LIMIT = 50

/** "Av. Brasil, Bonsucesso · Sentido Centro", omitindo o que não vier preenchido. */
export function describeRadarCollectionPoint(
  point: CollectionPointLike | undefined,
): string {
  if (!point) return ''
  const place = [point.location, point.district].filter(Boolean).join(', ')
  return [place, point.direction].filter(Boolean).join(' · ')
}

function foldText(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR')
}

/** Filtra por código (com ou sem zeros à esquerda), local, bairro e sentido. */
export function filterRadarCollectionPoints<T extends CollectionPointLike>(
  points: readonly T[],
  term: string,
  limit = RADAR_COLLECTION_POINT_RESULT_LIMIT,
): { items: T[]; total: number } {
  const query = foldText(term.trim())
  if (query === '') {
    return { items: points.slice(0, limit), total: points.length }
  }
  const digits = query.replace(/\D/g, '')
  const matches = points.filter((point) => {
    if (digits !== '' && digits === query && point.cetRioCode.includes(digits))
      return true
    return foldText(
      [point.cetRioCode, point.location, point.district, point.direction]
        .filter(Boolean)
        .join(' '),
    ).includes(query)
  })
  return { items: matches.slice(0, limit), total: matches.length }
}
