import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { RadarEquipmentCombobox } from '@/components/custom/radar-equipment-combobox'

const mockUseCollectionPoints = jest.fn()
jest.mock('@/hooks/useQueries/useCollectionPoints', () => ({
  useCollectionPoints: () => mockUseCollectionPoints(),
}))

function setup(props: {
  value: string
  savedCodes?: string[]
  onChange?: jest.Mock
}) {
  const onChange = props.onChange ?? jest.fn()
  render(
    <RadarEquipmentCombobox
      ariaLabel="Equipamento 1"
      {...props}
      onChange={onChange}
    />,
  )
  return onChange
}

beforeEach(() => {
  mockUseCollectionPoints.mockReturnValue({
    data: [
      {
        cetRioCode: '0000218',
        location: 'Av. Brasil',
        district: 'Bonsucesso',
        direction: 'Centro',
      },
      { cetRioCode: '0001171', location: 'Rua B', district: 'Tijuca' },
    ],
  })
})

it('mostra o local do equipamento selecionado', () => {
  setup({ value: '0000218' })
  expect(
    screen.getByText('Av. Brasil, Bonsucesso · Centro'),
  ).toBeInTheDocument()
})

it('filtra por bairro e seleciona pelo código', async () => {
  const onChange = setup({ value: '' })
  await userEvent.click(screen.getByLabelText('Equipamento 1'))
  await userEvent.type(screen.getByPlaceholderText(/Código, local/), 'tijuca')

  expect(
    screen.queryByRole('option', { name: /0000218/ }),
  ).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('option', { name: /0001171/ }))

  expect(onChange).toHaveBeenCalledWith('0001171')
})

it('completa com zeros o código digitado que não está na lista', async () => {
  const onChange = setup({ value: '' })
  await userEvent.click(screen.getByLabelText('Equipamento 1'))
  await userEvent.type(screen.getByPlaceholderText(/Código, local/), '55')
  await userEvent.click(screen.getByRole('option', { name: 'Usar 0000055' }))

  expect(onChange).toHaveBeenCalledWith('0000055')
})

it('avisa quando o valor atual não existe na lista', () => {
  setup({ value: '9999999' })
  expect(
    screen.getByText(
      'Equipamento 9999999 não encontrado na lista de pontos de coleta.',
    ),
  ).toBeInTheDocument()
})

it('não avisa para código já gravado no serviço', () => {
  setup({ value: '9999999', savedCodes: ['9999999'] })
  expect(screen.queryByText(/não encontrado/)).not.toBeInTheDocument()
})

it('avisa quando a lista não carrega e permite tentar de novo', async () => {
  const refetch = jest.fn()
  mockUseCollectionPoints.mockReturnValue({
    data: undefined,
    isError: true,
    refetch,
  })
  const onChange = setup({ value: '9999999' })
  expect(screen.queryByText(/não encontrado/)).not.toBeInTheDocument()

  await userEvent.click(screen.getByLabelText('Equipamento 1'))
  expect(
    screen.getByText('Não foi possível carregar a lista de equipamentos.'),
  ).toBeInTheDocument()
  expect(screen.queryByText('Carregando…')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
  expect(refetch).toHaveBeenCalled()

  await userEvent.type(screen.getByPlaceholderText(/Código, local/), '55')
  await userEvent.click(screen.getByRole('option', { name: 'Usar 0000055' }))
  expect(onChange).toHaveBeenCalledWith('0000055')
})

it('trata lista vazia como indisponível, sem acusar código inexistente', async () => {
  mockUseCollectionPoints.mockReturnValue({ data: [], refetch: jest.fn() })
  setup({ value: '9999999' })
  expect(screen.queryByText(/não encontrado/)).not.toBeInTheDocument()

  await userEvent.click(screen.getByLabelText('Equipamento 1'))
  expect(
    screen.getByText('Não foi possível carregar a lista de equipamentos.'),
  ).toBeInTheDocument()
})

it('não avisa enquanto a lista não carregou', () => {
  mockUseCollectionPoints.mockReturnValue({ data: undefined })
  setup({ value: '9999999' })
  expect(screen.queryByText(/não encontrado/)).not.toBeInTheDocument()
})
