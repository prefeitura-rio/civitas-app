import {
  dateRangeSchema,
  wideSearchSchema,
} from '@/app/(app)/veiculos/placas-correlatas-em-ccs/components/correlated-plates-in-case-sets-form'
import { generatePDFReport } from '@/http/cars/correlated-plates-in-case-sets/generate-pdf-report'

const mockPost = jest.fn()

jest.mock('@/lib/api', () => ({
  api: {
    post: (...args: unknown[]) => mockPost(...args),
  },
}))

describe('Multiple Correlated Plates form — 1 day per plate', () => {
  it('accepts a plate with a single-day range (00:00 to 23:59:59)', () => {
    const result = dateRangeSchema.safeParse({
      from: new Date(2026, 9, 1, 0, 0, 0, 0),
      to: new Date(2026, 9, 1, 23, 59, 59, 999),
    })
    expect(result.success).toBe(true)
  })

  it('rejects a plate range spanning more than one calendar day', () => {
    const result = dateRangeSchema.safeParse({
      from: new Date(2026, 9, 1, 0, 0, 0, 0),
      to: new Date(2026, 9, 2, 23, 59, 59, 999),
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toContain('apenas 1 dia')
    }
  })

  it('validates the whole form only with single-day ranges', () => {
    const valid = wideSearchSchema.safeParse({
      plate: ['ABC1D23', 'XYZ9K88'],
      date: [
        {
          from: new Date(2026, 9, 1, 0, 0, 0, 0),
          to: new Date(2026, 9, 1, 23, 59, 59, 999),
        },
        {
          from: new Date(2026, 9, 2, 0, 0, 0, 0),
          to: new Date(2026, 9, 2, 23, 59, 59, 999),
        },
      ],
      keep_buses: false,
      beforeAfter: 'both',
    })
    expect(valid.success).toBe(true)

    const invalid = wideSearchSchema.safeParse({
      plate: ['ABC1D23'],
      date: [
        {
          from: new Date(2026, 9, 1, 0, 0, 0, 0),
          to: new Date(2026, 9, 3, 23, 59, 59, 999),
        },
      ],
    })
    expect(invalid.success).toBe(false)
  })
})

describe('generatePDFReport payload', () => {
  beforeEach(() => {
    mockPost.mockReset()
  })

  it('sends the refactored payload without the legacy n_plates field', async () => {
    mockPost.mockResolvedValue({
      headers: { 'content-type': 'application/pdf' },
      data: new Blob(['%PDF-1.4'], { type: 'application/pdf' }),
    })

    const result = await generatePDFReport({
      requestedPlatesData: [
        {
          plate: 'ABC1D23',
          start: '2026-10-01T00:00:00',
          end: '2026-10-01T23:59:59',
        },
        {
          plate: 'XYZ9K88',
          start: '2026-10-02T00:00:00',
          end: '2026-10-02T23:59:59',
        },
      ],
      nMinutes: 1,
      minDifferentTargets: 2,
      keepBuses: false,
      beforeAfter: 'both',
    })

    expect(mockPost).toHaveBeenCalledTimes(1)
    const [url, body, options] = mockPost.mock.calls[0]
    expect(url).toBe('/pdf/multiple-correlated-plates')
    expect(options).toEqual({ responseType: 'blob' })
    expect(body).not.toHaveProperty('n_plates')
    expect(body).toMatchObject({
      n_minutes: 1,
      min_different_targets: 2,
      keep_buses: false,
      before_after: 'both',
      requested_plates_data: [
        {
          plate: 'ABC1D23',
          start: '2026-10-01T00:00:00',
          end: '2026-10-01T23:59:59',
        },
        {
          plate: 'XYZ9K88',
          start: '2026-10-02T00:00:00',
          end: '2026-10-02T23:59:59',
        },
      ],
    })
    expect(body.n_plates).toBeUndefined()
    expect(result.pdf?.filename).toMatch(/\.pdf$/)
  })
})
