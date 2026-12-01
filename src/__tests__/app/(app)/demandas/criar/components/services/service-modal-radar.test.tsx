import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ServiceModal } from '@/app/(app)/demandas/criar/components/services/service-modal'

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

it('informa os equipamentos em campos de texto', async () => {
  const onSave = renderRadarModal()

  await userEvent.click(
    screen.getByRole('button', { name: 'Adicionar equipamento' }),
  )
  await userEvent.type(screen.getByLabelText('Equipamento 1'), '218')
  await userEvent.click(
    screen.getByRole('button', { name: 'Adicionar equipamento' }),
  )
  await userEvent.type(screen.getByLabelText('Equipamento 2'), '0000219')
  await userEvent.click(screen.getByRole('button', { name: /salvar/i }))

  expect(onSave.mock.calls[0][0].collection_point_ids).toEqual([
    '218',
    '0000219',
  ])
})
