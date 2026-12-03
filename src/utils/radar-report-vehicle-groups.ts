export function groupRadarReportRowsByPlate<T extends { plate: string }>(
  rows: T[],
): T[][] {
  const groups = new Map<string, T[]>()

  rows.forEach((row) => {
    const group = groups.get(row.plate)
    if (group) {
      group.push(row)
    } else {
      groups.set(row.plate, [row])
    }
  })

  return Array.from(groups.values())
}
