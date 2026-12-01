import { render, screen } from '@testing-library/react'

import { RequiredMark } from '@/components/custom/required-mark'

it('mostra o asterisco e anuncia o campo como obrigatório', () => {
  render(
    <label>
      Natureza
      <RequiredMark />
    </label>,
  )

  expect(screen.getByText('*')).toHaveAttribute('aria-hidden', 'true')
  expect(screen.getByText('(obrigatório)')).toHaveClass('sr-only')
})
