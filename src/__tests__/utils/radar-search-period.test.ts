import { radarSearchPeriodError } from '@/utils/radar-search-period'

const start = new Date(2026, 10, 30, 8, 0)
const plus = (minutes: number, from = start) =>
  new Date(from.getTime() + minutes * 60 * 1000)

describe('radarSearchPeriodError', () => {
  it.each([
    [start, plus(5 * 60)],
    [start, null],
    [null, null],
  ])('aceita até 5 horas ou período incompleto', (from, to) => {
    expect(radarSearchPeriodError(from, to)).toBeNull()
  })

  it('rejeita fim igual ou anterior ao início', () => {
    expect(radarSearchPeriodError(start, start)).toBe(
      'A data/hora de fim deve ser posterior à data/hora de início',
    )
  })

  it('rejeita mais de 5 horas', () => {
    expect(radarSearchPeriodError(start, plus(5 * 60 + 1))).toBe(
      'O intervalo máximo permitido é de 5 horas',
    )
  })

  it('rejeita período antes de 01/06/2024', () => {
    const early = new Date(2024, 4, 31, 23, 0)
    expect(radarSearchPeriodError(early, plus(60, early))).toBe(
      'O período deve começar a partir de 01/06/2024',
    )
  })
})
