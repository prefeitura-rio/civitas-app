import { render, screen, within } from '@testing-library/react'

import { CollectionPointPickerField } from '@/components/custom/collection-point-picker'

jest.mock('supercluster', () =>
  jest.requireActual('../../../node_modules/supercluster/dist/supercluster.js'),
)
jest.mock(
  '@/components/custom/collection-point-picker/collection-point-picker-dialog',
  () => ({ CollectionPointPickerDialog: () => null }),
)
jest.mock('@/http/mapbox/get-places', () => ({ getPlaces: jest.fn() }))
jest.mock('@/hooks/useQueries/useCollectionPoints', () => ({
  useCollectionPoints: () => ({
    isLoading: false,
    isPending: false,
    data: [
      {
        cetRioCode: '0000218',
        location: 'Av. Brasil, 500',
        district: 'Penha',
        direction: 'Centro',
        lane: null,
        latitude: 0,
        longitude: 0,
      },
    ],
  }),
}))

it.failing('lista os equipamentos selecionados com local e sentido', () => {
  render(
    <CollectionPointPickerField
      label="Equipamentos"
      value={['0000218', '0000999']}
      onChange={jest.fn()}
      showSelectedList
    />,
  )

  const list = screen.getByRole('list', { name: 'Equipamentos selecionados' })
  const items = within(list).getAllByRole('listitem')
  expect(items).toHaveLength(2)
  expect(items[0]).toHaveTextContent('0000218')
  expect(items[0]).toHaveTextContent('Av. Brasil, 500')
  expect(items[0]).toHaveTextContent('Penha · Centro')
  expect(items[1]).toHaveTextContent('0000999')
  expect(items[1]).toHaveTextContent(
    'Não encontrado na lista de pontos de coleta',
  )
})
