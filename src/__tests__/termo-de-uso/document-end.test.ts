import { hasReachedDocumentEnd } from '@/app/termo-de-uso/document-end'

describe('hasReachedDocumentEnd', () => {
  it('stays false before the document has a size', () => {
    expect(hasReachedDocumentEnd(0, 0, 0)).toBe(false)
    expect(hasReachedDocumentEnd(0, 400, 0)).toBe(false)
  })

  it('is true when the whole document fits without scrolling', () => {
    expect(hasReachedDocumentEnd(0, 400, 400)).toBe(true)
    expect(hasReachedDocumentEnd(0, 500, 320)).toBe(true)
  })

  it('stays false until the bottom enters the visible area', () => {
    expect(hasReachedDocumentEnd(0, 200, 800)).toBe(false)
    expect(hasReachedDocumentEnd(600, 200, 800)).toBe(true)
  })
})
