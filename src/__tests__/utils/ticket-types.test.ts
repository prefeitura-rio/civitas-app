import { isPreliminarySurveyTypeName } from '@/utils/ticket-types'

describe('isPreliminarySurveyTypeName', () => {
  it.each([
    ['Levantamento Prévio', true],
    ['  levantamento prévio ', true],
    ['Convencional', false],
    ['', false],
    [undefined, false],
  ])('%p → %p', (name, expected) => {
    expect(isPreliminarySurveyTypeName(name)).toBe(expected)
  })
})
