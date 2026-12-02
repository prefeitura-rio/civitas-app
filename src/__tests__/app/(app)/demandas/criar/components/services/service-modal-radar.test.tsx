import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ServiceModal } from '@/app/(app)/demandas/criar/components/services/service-modal'

jest.mock('@/hooks/useQueries/useCollectionPoints', () => ({
  useCollectionPoints: () => ({
    data: [
      {
        cetRioCode: '0000218',
        location: 'Av. Brasil',
        district: 'Bonsucesso',
        direction: 'Centro',
      },
      { cetRioCode: '0000219', location: 'Rua A', district: 'Centro' },
    ],
  }),
}))

function renderRadarModal() {
  const onSave = jest.fn()
  render(
    <ServiceModal
      variant="drawer"
      serviceModalOpen="radar_search"
      editIndex={null}
      closeServiceModal={jest.fn()}
      onSaveBuscaPorPlaca={onSave}
      onSaveBuscaPorRadar={onSave}
      onSaveCerco={onSave}
      onSaveBuscaPorImagem={onSave}
      onSavePlacasCorrelatas={onSave}
      onSavePlacasConjuntas={onSave}
      onSaveReservaImagem={onSave}
      onSaveAnaliseImagem={onSave}
      onSaveOutros={onSave}
      onSaveAtlasCivitas={onSave}
    />,
  )
  return onSave
}

it('mostra o rótulo do período uma única vez', () => {
  renderRadarModal()

  expect(screen.getAllByText(/Período da busca/)).toHaveLength(1)
})

it('salva o serviço vazio (os campos são exigidos só ao concluir)', async () => {
  const onSave = renderRadarModal()

  await userEvent.click(screen.getByRole('button', { name: /salvar/i }))

  expect(onSave).toHaveBeenCalled()
})

async function pickEquipment(label: string, search: string, option: RegExp) {
  await userEvent.click(screen.getByLabelText(label))
  await userEvent.type(
    screen.getByPlaceholderText(/Código, local ou bairro/),
    search,
  )
  await userEvent.click(await screen.findByRole('option', { name: option }))
}

it('escolhe os equipamentos pela lista de pontos de coleta', async () => {
  const onSave = renderRadarModal()

  await userEvent.click(
    screen.getByRole('button', { name: 'Adicionar equipamento' }),
  )
  await pickEquipment('Equipamento 1', 'brasil', /0000218/)
  expect(
    screen.getByText('Av. Brasil, Bonsucesso · Centro'),
  ).toBeInTheDocument()

  await userEvent.click(
    screen.getByRole('button', { name: 'Adicionar equipamento' }),
  )
  await pickEquipment('Equipamento 2', '219', /0000219/)
  await userEvent.click(screen.getByRole('button', { name: /salvar/i }))

  expect(onSave.mock.calls[0][0].collection_point_ids).toEqual([
    '0000218',
    '0000219',
  ])
})

it('aceita código digitado fora da lista e avisa que não existe', async () => {
  renderRadarModal()

  await userEvent.click(
    screen.getByRole('button', { name: 'Adicionar equipamento' }),
  )
  await pickEquipment('Equipamento 1', '9999', /Usar 0009999/)

  expect(
    screen.getByText(
      'Equipamento 0009999 não encontrado na lista de pontos de coleta.',
    ),
  ).toBeInTheDocument()
})
