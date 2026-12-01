import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ServiceModal } from '@/app/(app)/demandas/criar/components/services/service-modal'

jest.mock('@/components/custom/collection-point-picker', () => ({
  CollectionPointPickerField: () => null,
}))

function renderRadarModal(serviceParamsRequired: boolean) {
  const onSave = jest.fn()
  render(
    <ServiceModal
      variant="drawer"
      serviceModalOpen="radar_search"
      editIndex={null}
      closeServiceModal={jest.fn()}
      serviceParamsRequired={serviceParamsRequired}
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

it.failing('mostra o rótulo do período uma única vez', () => {
  renderRadarModal(false)

  expect(screen.getAllByText(/Período da busca/)).toHaveLength(1)
})

it('fora do LP não salva sem período e equipamento', async () => {
  const onSave = renderRadarModal(true)

  await userEvent.click(screen.getByRole('button', { name: /salvar/i }))

  expect(onSave).not.toHaveBeenCalled()
  expect(
    await screen.findByText('Selecione pelo menos um equipamento'),
  ).toBeInTheDocument()
})

it('no LP salva o serviço vazio', async () => {
  const onSave = renderRadarModal(false)

  await userEvent.click(screen.getByRole('button', { name: /salvar/i }))

  expect(onSave).toHaveBeenCalled()
})
