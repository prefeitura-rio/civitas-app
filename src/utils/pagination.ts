export const MAX_PAGE_SIZE = 100

export function parsePageSize(
  value: string | null | undefined,
  defaultSize = 10,
): number {
  const n = Number(value)
  if (!value || !Number.isFinite(n) || n < 1) return defaultSize
  return Math.min(MAX_PAGE_SIZE, Math.floor(n))
}
