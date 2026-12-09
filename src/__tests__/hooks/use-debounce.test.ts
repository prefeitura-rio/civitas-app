import { act, renderHook } from '@testing-library/react'

import { useDebounce as reexportedUseDebounce } from '@/components/custom/multiselect-with-search'
import { useDebounce } from '@/hooks/use-debounce'

describe('useDebounce', () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('uses a default delay of 500 ms and updates only after the timer expires', () => {
    const { result, rerender } = renderHook(({ value }) => useDebounce(value), {
      initialProps: { value: 'a' },
    })

    expect(result.current).toBe('a')

    rerender({ value: 'ab' })
    act(() => {
      jest.advanceTimersByTime(499)
    })
    expect(result.current).toBe('a')

    act(() => {
      jest.advanceTimersByTime(1)
    })
    expect(result.current).toBe('ab')
  })

  it('resets the pending timer on rapid changes and respects custom delay', () => {
    const { result, rerender } = renderHook(
      ({ value, delay }) => useDebounce(value, delay),
      { initialProps: { value: 'start', delay: 250 } },
    )

    rerender({ value: 'first', delay: 250 })
    act(() => {
      jest.advanceTimersByTime(200)
    })
    expect(result.current).toBe('start')

    rerender({ value: 'second', delay: 250 })
    act(() => {
      jest.advanceTimersByTime(249)
    })
    expect(result.current).toBe('start')

    act(() => {
      jest.advanceTimersByTime(1)
    })
    expect(result.current).toBe('second')
  })

  it('clears the pending timeout on unmount', () => {
    const clearTimeoutSpy = jest.spyOn(global, 'clearTimeout')
    const { unmount } = renderHook(({ value }) => useDebounce(value, 300), {
      initialProps: { value: 'initial' },
    })

    unmount()
    expect(clearTimeoutSpy).toHaveBeenCalled()
    clearTimeoutSpy.mockRestore()
  })

  it('keeps backwards-compatible re-export in multiselect-with-search', () => {
    expect(reexportedUseDebounce).toBe(useDebounce)
  })
})
