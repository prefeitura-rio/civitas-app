import { MAX_PAGE_SIZE, parsePageSize } from '@/utils/pagination'

describe('parsePageSize', () => {
  it.each([
    [null, 10],
    ['', 10],
    ['abc', 10],
    ['0', 10],
    ['-5', 10],
    ['20', 20],
    ['20.7', 20],
    ['100', 100],
    ['500', MAX_PAGE_SIZE],
  ])('parses %p as %p', (value, expected) => {
    expect(parsePageSize(value)).toBe(expected)
  })

  it('uses the given default', () => {
    expect(parsePageSize(null, 20)).toBe(20)
  })
})
