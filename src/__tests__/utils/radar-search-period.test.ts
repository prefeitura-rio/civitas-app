import {
  applyRadarSearchEnd,
  applyRadarSearchStart,
  defaultRadarSearchPeriod,
  radarSearchEndLimit,
  radarSearchPeriodError,
} from '@/utils/radar-search-period'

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

describe('período pré-selecionado e limites do "até"', () => {
  const now = new Date(2026, 11, 2, 14, 17, 40)

  it('pré-seleciona das últimas 5 horas até agora, sem segundos', () => {
    const { start, end } = defaultRadarSearchPeriod(now)
    expect(end).toEqual(new Date(2026, 11, 2, 14, 17, 0))
    expect(start).toEqual(new Date(2026, 11, 2, 9, 17, 0))
  })

  it('limita o "até" a 5 horas depois do início', () => {
    const start = new Date(2026, 11, 1, 8, 0)
    expect(radarSearchEndLimit(start, now)).toEqual(
      new Date(2026, 11, 1, 13, 0),
    )
  })

  it('limita o "até" a agora quando 5 horas passam de agora', () => {
    const start = new Date(2026, 11, 2, 12, 0)
    expect(radarSearchEndLimit(start, now)).toEqual(now)
  })

  it('trocar o início mantém o "até" que ainda cabe', () => {
    const period = {
      start: new Date(2026, 11, 1, 8, 0),
      end: new Date(2026, 11, 1, 11, 0),
    }
    const next = applyRadarSearchStart(period, new Date(2026, 11, 1, 7, 0), now)
    expect(next.end).toEqual(period.end)
  })

  it('trocar o início leva o "até" ao limite quando ele não cabe mais', () => {
    const period = {
      start: new Date(2026, 11, 1, 8, 0),
      end: new Date(2026, 11, 1, 11, 0),
    }
    const next = applyRadarSearchStart(period, new Date(2026, 11, 1, 9, 0), now)
    expect(next.start).toEqual(new Date(2026, 11, 1, 9, 0))
    expect(next.end).toEqual(new Date(2026, 11, 1, 11, 0))
    const far = applyRadarSearchStart(period, new Date(2026, 11, 1, 20, 0), now)
    expect(far.end).toEqual(new Date(2026, 11, 2, 1, 0))
  })

  it('início no futuro vira agora', () => {
    const next = applyRadarSearchStart(
      { start: undefined, end: undefined },
      new Date(2026, 11, 3, 10, 0),
      now,
    )
    expect(next.start).toEqual(now)
    expect(next.end).toEqual(now)
  })

  it('o "até" escolhido além de 5 horas fica no limite', () => {
    const period = {
      start: new Date(2026, 11, 1, 8, 0),
      end: new Date(2026, 11, 1, 10, 0),
    }
    const next = applyRadarSearchEnd(period, new Date(2026, 11, 2, 10, 0), now)
    expect(next.end).toEqual(new Date(2026, 11, 1, 13, 0))
  })

  it('o "até" escolhido antes do início fica no início', () => {
    const period = {
      start: new Date(2026, 11, 1, 8, 0),
      end: new Date(2026, 11, 1, 10, 0),
    }
    const next = applyRadarSearchEnd(period, new Date(2026, 11, 1, 6, 0), now)
    expect(next.end).toEqual(period.start)
  })

  it('sem início, o "até" só não passa de agora', () => {
    const next = applyRadarSearchEnd(
      { start: undefined, end: undefined },
      new Date(2026, 11, 5, 10, 0),
      now,
    )
    expect(next.end).toEqual(now)
  })
})
