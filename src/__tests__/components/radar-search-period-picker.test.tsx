import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { RadarSearchPeriodPicker } from '@/components/custom/radar-search-period-picker'

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 10, 14, 30) })
})

afterEach(() => {
  jest.useRealTimers()
})

function setup(start: Date, end: Date) {
  const onChange = jest.fn()
  render(
    <RadarSearchPeriodPicker start={start} end={end} onChange={onChange} />,
  )
  return {
    onChange,
    user: userEvent.setup({ advanceTimers: jest.advanceTimersByTime }),
  }
}

function dayButton(day: number) {
  return screen.getByRole('gridcell', { name: String(day) })
}

it('no "até" só deixa habilitados os dias dentro de 5 horas do início', async () => {
  const { user } = setup(
    new Date(2026, 11, 8, 20, 0),
    new Date(2026, 11, 9, 1, 0),
  )

  await user.click(screen.getByRole('button', { name: /09 dez, 2026 01:00/ }))

  expect(dayButton(8)).toBeEnabled()
  expect(dayButton(9)).toBeEnabled()
  expect(dayButton(10)).toBeDisabled()
  expect(dayButton(7)).toBeDisabled()
})

it('no "de" não deixa escolher dias futuros', async () => {
  const { user } = setup(
    new Date(2026, 11, 10, 9, 30),
    new Date(2026, 11, 10, 14, 30),
  )

  await user.click(screen.getByRole('button', { name: /10 dez, 2026 09:30/ }))

  expect(dayButton(10)).toBeEnabled()
  expect(dayButton(11)).toBeDisabled()
})

it('trocar o início leva o "até" para início + 5 horas', async () => {
  const { user, onChange } = setup(
    new Date(2026, 11, 10, 9, 30),
    new Date(2026, 11, 10, 14, 30),
  )

  await user.click(screen.getByRole('button', { name: /10 dez, 2026 09:30/ }))
  await user.click(dayButton(9))

  const { start, end } = onChange.mock.calls[0][0]
  expect(start).toEqual(new Date(2026, 11, 9, 9, 30))
  expect(end).toEqual(new Date(2026, 11, 9, 14, 30))
})
