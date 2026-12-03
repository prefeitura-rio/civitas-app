import { renderHook } from '@testing-library/react'

import { useTimeValidation } from '@/hooks/searchForm/useTimeValidation'
import { radarDateRangeSchema } from '@/utils/zod-schemas'

const start = new Date(2026, 10, 30, 8, 0)
const at = (hours: number, minutes = 0) =>
  new Date(start.getTime() + (hours * 60 + minutes) * 60 * 1000)

describe('useTimeValidation', () => {
  it('aceita até 5 horas', () => {
    const end = at(5)
    const { result } = renderHook(() => useTimeValidation(start, end))

    expect(result.current).toEqual({
      isValid: true,
      message: '',
      duration: 5 * 60 * 60 * 1000,
    })
  })

  it('rejeita mais de 5 horas informando a duração atual', () => {
    const end = at(5, 30)
    const { result } = renderHook(() => useTimeValidation(start, end))

    expect(result.current.isValid).toBe(false)
    expect(result.current.message).toBe(
      'Máximo de 5 horas permitido (atual: 5h 30min)',
    )
  })

  it('rejeita fim igual ou anterior ao início', () => {
    const { result } = renderHook(() => useTimeValidation(start, start))

    expect(result.current.isValid).toBe(false)
    expect(result.current.message).toBe(
      'A data/hora de fim deve ser posterior à data/hora de início',
    )
  })
})

describe('radarDateRangeSchema', () => {
  it('aceita até 5 horas', () => {
    expect(
      radarDateRangeSchema.safeParse({ from: start, to: at(5) }).success,
    ).toBe(true)
  })

  it('rejeita mais de 5 horas', () => {
    const result = radarDateRangeSchema.safeParse({ from: start, to: at(5, 1) })

    expect(result.success).toBe(false)
    expect(result.error?.issues.map((i) => i.message)).toEqual([
      'O intervalo máximo permitido é de 5 horas',
    ])
  })
})
