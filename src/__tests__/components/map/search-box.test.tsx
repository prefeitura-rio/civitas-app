import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Feature, FeatureCollection } from 'geojson'

import { SearchBox } from '@/app/(app)/veiculos/components/map/components/search-box'
import { getPlaces } from '@/http/mapbox/get-places'
import { getReversePlaces } from '@/http/mapbox/get-reverse-places'
import type { Camera, CollectionPoint } from '@/models/entities'
import { getCoincidentPointOffsets } from '@/utils/coincident-point-offsets'

jest.mock('@/utils/coincident-point-offsets', () => {
  const actual = jest.requireActual('@/utils/coincident-point-offsets')
  return {
    ...actual,
    getCoincidentPointOffsets: jest.fn(actual.getCoincidentPointOffsets),
  }
})

jest.mock('@/http/mapbox/get-places', () => ({
  getPlaces: jest.fn(),
}))
jest.mock('@/http/mapbox/get-reverse-places', () => ({
  getReversePlaces: jest.fn(),
}))
const mockSetRadarInfoMode = jest.fn()
jest.mock('@/stores/use-map-store', () => ({
  useMapStore: Object.assign(jest.fn(), {
    getState: () => ({ setRadarInfoMode: mockSetRadarInfoMode }),
  }),
}))

const mockGetPlaces = getPlaces as jest.MockedFunction<typeof getPlaces>

describe('SearchBox', () => {
  let queryClient: QueryClient
  const mockSetAddressMarker = jest.fn()
  const mockSetIsVisible = jest.fn()
  const mockSetViewport = jest.fn()
  const mockSetSelectedRadar = jest.fn()
  const mockSetSelectedCamera = jest.fn()
  const mockSelectCamera = jest.fn()
  const defaultPlaceholder = 'Pesquise um endereço, equipamento ou coordenadas'
  const addressOnlyPlaceholder =
    'Pesquise um endereço ou coordenadas (ex: -22.808889, -43.413889)'

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
        },
      },
    })

    jest.clearAllMocks()
    mockGetPlaces.mockReset()
    jest.mocked(getReversePlaces).mockReset()
    mockSetRadarInfoMode.mockClear()
  })

  afterEach(() => {
    queryClient.clear()
  })

  const createWrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )

  const mockSuggestions: Feature[] = [
    {
      type: 'Feature',
      properties: {
        full_address: 'Avenida Rio Branco, Centro, Rio de Janeiro, Brazil',
        coordinates: {
          latitude: -22.9068,
          longitude: -43.1729,
        },
      },
      geometry: {
        type: 'Point',
        coordinates: [-43.1729, -22.9068],
      },
    },
    {
      type: 'Feature',
      properties: {
        full_address: 'Rua da Assembleia, Centro, Rio de Janeiro, Brazil',
        coordinates: {
          latitude: -22.9069,
          longitude: -43.173,
        },
      },
      geometry: {
        type: 'Point',
        coordinates: [-43.173, -22.9069],
      },
    },
  ]

  const equipment: CollectionPoint = {
    cetRioCode: '0002573',
    equipmentCodes: ['9876'],
    codigoPontoColeta: '5432',
    company: 'CETRIO',
    location: 'Rua do equipamento',
    latitude: -22.9,
    longitude: -43.2,
    district: null,
    direction: null,
    lane: null,
    lastDetectionTime: null,
    activeInLast24Hours: true,
  }

  it('queries the final address only after 400 ms without typing', async () => {
    jest.useFakeTimers()
    mockGetPlaces.mockResolvedValue({
      type: 'FeatureCollection',
      features: mockSuggestions,
    })
    const { unmount } = render(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
        setSelectedRadar={mockSetSelectedRadar}
        selectCamera={mockSelectCamera}
      />,
      { wrapper: createWrapper },
    )
    try {
      const input = screen.getByPlaceholderText(addressOnlyPlaceholder)
      fireEvent.focus(input)
      fireEvent.change(input, { target: { value: 'Rua' } })
      act(() => jest.advanceTimersByTime(200))
      fireEvent.change(input, { target: { value: 'Rua da Assembleia' } })
      await act(async () => {
        jest.advanceTimersByTime(399)
      })
      expect(mockGetPlaces).not.toHaveBeenCalled()
      await act(async () => {
        jest.advanceTimersByTime(1)
      })
      await act(async () => {
        jest.advanceTimersByTime(0)
      })
      expect(mockGetPlaces).toHaveBeenCalledTimes(1)
      expect(mockGetPlaces).toHaveBeenCalledWith('Rua da Assembleia', {
        signal: expect.any(AbortSignal),
        proximity: undefined,
      })
      expect(
        screen.getByText(mockSuggestions[0].properties!.full_address),
      ).toBeVisible()
      fireEvent.change(input, { target: { value: 'Rua nova' } })
      expect(
        screen.queryByText(mockSuggestions[0].properties!.full_address),
      ).not.toBeInTheDocument()
      fireEvent.change(input, { target: { value: '' } })
      await act(async () => {
        jest.advanceTimersByTime(400)
      })
      expect(mockGetPlaces).toHaveBeenCalledTimes(1)
    } finally {
      unmount()
      jest.useRealTimers()
    }
  })

  it('removes filtered equipment from suggestions', () => {
    const hidden = { ...equipment, company: 'CIVITAS' }
    const radars = [equipment, hidden]
    const props = {
      isVisible: false,
      setAddressMarker: mockSetAddressMarker,
      setIsVisible: mockSetIsVisible,
      setViewport: mockSetViewport,
      radars,
      visibleCameras: [],
    }
    const { rerender } = render(
      <SearchBox {...props} visibleRadars={radars} />,
      { wrapper: createWrapper },
    )
    const input = screen.getByPlaceholderText(defaultPlaceholder)
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: '2573' } })
    expect(screen.getByText('Equipamentos (2)')).toBeVisible()
    rerender(<SearchBox {...props} visibleRadars={[equipment]} />)
    expect(screen.getByText('Equipamentos (1)')).toBeVisible()
    expect(
      screen.queryByRole('option', { name: /CIVITAS/ }),
    ).not.toBeInTheDocument()
    rerender(<SearchBox {...props} visibleRadars={[]} />)
    expect(
      screen.queryByRole('group', { name: 'Equipamentos encontrados' }),
    ).not.toBeInTheDocument()
    expect(mockSetViewport).not.toHaveBeenCalled()
  })

  it.each([1, 2])(
    'lists all %i equipment matches and opens the chosen location',
    (count) => {
      const radars = Array.from({ length: count }, (_, index) => ({
        ...equipment,
        company: index === 0 ? 'CETRIO' : 'CIVITAS',
        latitude: equipment.latitude + index / 100,
      }))
      render(
        <SearchBox
          isVisible={false}
          setAddressMarker={mockSetAddressMarker}
          setIsVisible={mockSetIsVisible}
          setViewport={mockSetViewport}
          setSelectedRadar={mockSetSelectedRadar}
          setSelectedCamera={mockSetSelectedCamera}
          selectCamera={mockSelectCamera}
          radars={radars}
        />,
        { wrapper: createWrapper },
      )
      const input = screen.getByPlaceholderText(defaultPlaceholder)
      fireEvent.focus(input)
      fireEvent.change(input, { target: { value: '2573' } })
      expect(screen.getByText(`Equipamentos (${count})`)).toBeVisible()
      const options = screen.getAllByRole('option')
      expect(options).toHaveLength(count)
      fireEvent.click(options[count - 1])
      expect(mockSetViewport).toHaveBeenCalledWith({
        zoom: 18,
        longitude: radars[count - 1].longitude,
        latitude: radars[count - 1].latitude,
      })
      expect(mockGetPlaces).not.toHaveBeenCalled()
      expect(mockSetAddressMarker).toHaveBeenCalledWith(null)
      expect(mockSetAddressMarker).toHaveBeenCalledTimes(1)
      expect(mockSetIsVisible).toHaveBeenCalledWith(false)
      expect(mockSetRadarInfoMode).toHaveBeenCalledWith(radars[count - 1])
      expect(mockSetSelectedCamera).toHaveBeenCalledWith(null)
      expect(mockSelectCamera).not.toHaveBeenCalled()
      fireEvent.change(input, { target: { value: '2573' } })
      expect(screen.getByText(`Equipamentos (${count})`)).toBeVisible()
    },
  )

  it.each(['LPR', 'camera', 'both', 'multiple LPRs'])(
    'handles Enter with %s matches without choosing an ambiguous result',
    async (matches) => {
      const camera: Camera = {
        code: '2573',
        location: 'Câmera da avenida',
        latitude: -22.95,
        longitude: -43.25,
        zone: '',
        streamingUrl: '',
        sistemaOrigem: 'TIXI',
      }
      const radars =
        matches === 'camera'
          ? []
          : matches === 'multiple LPRs'
            ? [equipment, { ...equipment, company: 'CIVITAS' }]
            : [equipment]
      const cameras = matches === 'camera' || matches === 'both' ? [camera] : []
      const onSubmit = jest.fn()
      const user = userEvent.setup()
      render(
        <SearchBox
          isVisible={false}
          setAddressMarker={mockSetAddressMarker}
          setIsVisible={mockSetIsVisible}
          setViewport={mockSetViewport}
          setSelectedRadar={mockSetSelectedRadar}
          setSelectedCamera={mockSetSelectedCamera}
          selectCamera={mockSelectCamera}
          radars={radars}
          cameras={cameras}
          onSubmit={onSubmit}
        />,
        { wrapper: createWrapper },
      )
      const input = screen.getByPlaceholderText(defaultPlaceholder)
      await user.type(input, '2573')
      await user.keyboard('{Enter}')

      expect(onSubmit).not.toHaveBeenCalled()
      if (matches === 'both' || matches === 'multiple LPRs') {
        expect(mockSetViewport).not.toHaveBeenCalled()
        expect(mockSetRadarInfoMode).not.toHaveBeenCalled()
        expect(mockSelectCamera).not.toHaveBeenCalled()
        expect(mockSetSelectedCamera).not.toHaveBeenCalled()
        expect(mockSetSelectedRadar).not.toHaveBeenCalled()
        expect(
          screen.getByRole('group', { name: 'Equipamentos encontrados' })
            .parentElement,
        ).not.toHaveClass('hidden')
        expect(screen.getByText('Equipamentos (2)')).toBeVisible()
      } else {
        const target = matches === 'LPR' ? equipment : camera
        expect(mockSetViewport).toHaveBeenCalledWith({
          zoom: 18,
          longitude: target.longitude,
          latitude: target.latitude,
        })
        expect(mockSetAddressMarker).toHaveBeenCalledWith(null)
        expect(mockSetIsVisible).toHaveBeenCalledWith(false)
        expect(
          screen.getByRole('group', {
            name: 'Equipamentos encontrados',
            hidden: true,
          }).parentElement,
        ).toHaveClass('hidden')
        if (matches === 'LPR') {
          expect(mockSetRadarInfoMode).toHaveBeenCalledWith(equipment)
          expect(mockSetSelectedCamera).toHaveBeenCalledWith(null)
          expect(mockSelectCamera).not.toHaveBeenCalled()
        } else {
          expect(mockSelectCamera).toHaveBeenCalledWith(
            camera,
            expect.any(Function),
          )
          const clearRadar = mockSelectCamera.mock.calls[0][1]
          clearRadar()
          expect(mockSetSelectedRadar).toHaveBeenCalledWith(null)
          expect(mockSetRadarInfoMode).toHaveBeenCalledWith(null)
        }
      }
    },
  )

  it.each(['00009876', '5432'])(
    'does not list equipment matching only an alternate code %s',
    (query) => {
      mockGetPlaces.mockResolvedValue({
        type: 'FeatureCollection',
        features: [],
      })
      render(
        <SearchBox
          isVisible={false}
          setAddressMarker={mockSetAddressMarker}
          setIsVisible={mockSetIsVisible}
          setViewport={mockSetViewport}
          radars={[equipment]}
        />,
        { wrapper: createWrapper },
      )
      const input = screen.getByPlaceholderText(defaultPlaceholder)
      fireEvent.focus(input)
      fireEvent.change(input, { target: { value: query } })
      expect(
        screen.queryByRole('group', { name: 'Equipamentos encontrados' }),
      ).not.toBeInTheDocument()
    },
  )

  it.each(['3', '0003'])(
    'matches only the full code, ignoring leading zeroes: %s',
    (query) => {
      const radars = ['0003', '123', '00023', '2239', '0002031', '0002238'].map(
        (code) => ({
          ...equipment,
          cetRioCode: code,
          codigoPontoColeta: code === '0002238' ? '0003' : null,
          equipmentCodes: code === '0002031' ? ['3'] : [],
        }),
      )
      render(
        <SearchBox
          isVisible={false}
          setAddressMarker={mockSetAddressMarker}
          setIsVisible={mockSetIsVisible}
          setViewport={mockSetViewport}
          radars={radars}
        />,
        { wrapper: createWrapper },
      )
      const input = screen.getByPlaceholderText(defaultPlaceholder)
      fireEvent.focus(input)
      fireEvent.change(input, { target: { value: query } })
      expect(screen.getByText('Equipamentos (1)')).toBeVisible()
      expect(screen.getByText('0003 · LPR · CETRIO')).toBeVisible()
      expect(
        screen.queryByRole('option', { name: /123/ }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('option', { name: /00023/ }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('option', { name: /2239/ }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('option', { name: /0002031/ }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('option', { name: /0002238/ }),
      ).not.toBeInTheDocument()

      fireEvent.change(input, { target: { value: '0023' } })
      expect(screen.getByText('Equipamentos (1)')).toBeVisible()
      expect(screen.getByText('00023 · LPR · CETRIO')).toBeVisible()
      expect(
        screen.queryByRole('option', { name: /123/ }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('option', { name: /0003/ }),
      ).not.toBeInTheDocument()
    },
  )

  it('includes cameras sharing the equipment number', () => {
    const camera: Camera = {
      code: '2573',
      location: 'Câmera da avenida',
      latitude: -22.95,
      longitude: -43.25,
      zone: '',
      streamingUrl: '',
      sistemaOrigem: 'TIXI',
    }
    render(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
        setSelectedRadar={mockSetSelectedRadar}
        selectCamera={mockSelectCamera}
        radars={[equipment]}
        cameras={[camera]}
      />,
      { wrapper: createWrapper },
    )
    const input = screen.getByPlaceholderText(defaultPlaceholder)
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: '2573' } })
    expect(screen.getByText('Equipamentos (2)')).toBeVisible()
    fireEvent.click(
      screen.getByRole('option', { name: /2573 · Câmera · TIXI/ }),
    )
    expect(mockSetViewport).toHaveBeenCalledWith({
      zoom: 18,
      longitude: camera.longitude,
      latitude: camera.latitude,
    })
    expect(mockSetAddressMarker).toHaveBeenCalledWith(null)
    expect(mockSelectCamera).toHaveBeenCalledWith(camera, expect.any(Function))
    expect(mockSetRadarInfoMode).not.toHaveBeenCalled()
  })

  it('shows and selects addresses outside Rio', async () => {
    mockGetPlaces.mockResolvedValue({
      type: 'FeatureCollection',
      features: [
        mockSuggestions[0],
        {
          ...mockSuggestions[0],
          properties: {
            full_address: 'Endereço em Nilópolis',
            coordinates: { longitude: -43.413889, latitude: -22.808889 },
          },
        },
      ],
    })
    render(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
      />,
      { wrapper: createWrapper },
    )
    const input = screen.getByPlaceholderText(addressOnlyPlaceholder)
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'Endereço' } })
    expect(
      await screen.findByText(mockSuggestions[0].properties!.full_address),
    ).toBeVisible()
    const outsideAddress = await screen.findByText('Endereço em Nilópolis')
    expect(outsideAddress).toBeVisible()
    expect(mockGetPlaces).toHaveBeenCalledWith('Endereço', {
      signal: expect.any(AbortSignal),
      proximity: undefined,
    })
    fireEvent.click(outsideAddress)
    expect(mockSetAddressMarker).toHaveBeenCalledWith({
      longitude: -43.413889,
      latitude: -22.808889,
    })
    expect(mockSetViewport).toHaveBeenCalledWith({
      zoom: 14.15,
      longitude: -43.413889,
      latitude: -22.808889,
    })
  })

  it.each([
    [-22.9068, -43.1729],
    [-22.808889, -43.413889],
    [-22.883, -43.103],
    [48.8566, 2.3522],
  ])('places a pin for coordinates %s, %s', async (latitude, longitude) => {
    jest.mocked(getReversePlaces).mockResolvedValue({
      type: 'FeatureCollection',
      features: mockSuggestions,
    })
    render(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
      />,
      { wrapper: createWrapper },
    )
    const input = screen.getByPlaceholderText(addressOnlyPlaceholder)
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: `${latitude}, ${longitude}` } })
    fireEvent.click(
      await screen.findByText(mockSuggestions[0].properties!.full_address),
    )
    expect(mockSetAddressMarker).toHaveBeenCalledWith({
      longitude,
      latitude,
    })
    expect(getReversePlaces).toHaveBeenCalledWith(
      latitude,
      longitude,
      expect.any(AbortSignal),
    )
    expect(mockSetViewport).toHaveBeenCalledWith({
      zoom: 14.15,
      longitude,
      latitude,
    })
    expect(mockSetIsVisible).toHaveBeenCalledWith(true)
  })

  it('should render search input with placeholder', () => {
    render(
      <SearchBox
        isVisible={true}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
        placeHolder={defaultPlaceholder}
      />,
      { wrapper: createWrapper },
    )

    expect(screen.getByPlaceholderText(defaultPlaceholder)).toBeInTheDocument()
  })

  it('should display suggestions with latitude and longitude when typing', async () => {
    const user = userEvent.setup()
    const mockResponse: FeatureCollection = {
      type: 'FeatureCollection',
      features: mockSuggestions,
    }
    mockGetPlaces.mockResolvedValue(mockResponse)

    render(
      <SearchBox
        isVisible={true}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
      />,
      { wrapper: createWrapper },
    )

    const input = screen.getByPlaceholderText(addressOnlyPlaceholder)

    // Foca no input para abrir as sugestões
    fireEvent.focus(input)

    // Digita algo para triggerar a busca
    await user.type(input, 'Rua Cândida')

    await waitFor(() => {
      expect(
        screen.getByText('Avenida Rio Branco, Centro, Rio de Janeiro, Brazil'),
      ).toBeInTheDocument()
      expect(
        screen.getByText('Lat: -22.906800, Lon: -43.172900'),
      ).toBeInTheDocument()
      expect(
        screen.getByText('Rua da Assembleia, Centro, Rio de Janeiro, Brazil'),
      ).toBeInTheDocument()
      expect(
        screen.getByText('Lat: -22.906900, Lon: -43.173000'),
      ).toBeInTheDocument()
    })
  })

  it('should call setViewport and setAddressMarker with correct coordinates when selecting a suggestion', async () => {
    const user = userEvent.setup()
    const mockResponse: FeatureCollection = {
      type: 'FeatureCollection',
      features: mockSuggestions,
    }
    mockGetPlaces.mockResolvedValue(mockResponse)

    render(
      <SearchBox
        isVisible={true}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
      />,
      { wrapper: createWrapper },
    )

    const input = screen.getByPlaceholderText(addressOnlyPlaceholder)

    // Foca no input para abrir as sugestões
    fireEvent.focus(input)

    // Digita algo para triggerar a busca
    await user.type(input, 'Rua Cândida')

    await waitFor(() => {
      const firstSuggestion = screen.getByText(
        'Avenida Rio Branco, Centro, Rio de Janeiro, Brazil',
      )
      fireEvent.click(firstSuggestion)
    })

    // Verifica se setViewport foi chamado com as coordenadas corretas
    expect(mockSetViewport).toHaveBeenCalledWith({
      zoom: 14.15,
      longitude: -43.1729,
      latitude: -22.9068,
    })

    // Verifica se setAddressMarker foi chamado com as coordenadas corretas
    expect(mockSetAddressMarker).toHaveBeenCalledWith({
      longitude: -43.1729,
      latitude: -22.9068,
    })

    // Verifica se setIsVisible foi chamado
    expect(mockSetIsVisible).toHaveBeenCalledWith(true)
  })

  it('should format coordinates with 6 decimal places', async () => {
    const user = userEvent.setup()
    const mockSuggestionsWithLongDecimals: Feature[] = [
      {
        type: 'Feature',
        properties: {
          full_address: 'Test Address',
          coordinates: {
            latitude: -22.906800123456,
            longitude: -43.172900654321,
          },
        },
        geometry: {
          type: 'Point',
          coordinates: [-43.172900654321, -22.906800123456],
        },
      },
    ]

    const mockResponse: FeatureCollection = {
      type: 'FeatureCollection',
      features: mockSuggestionsWithLongDecimals,
    }
    mockGetPlaces.mockResolvedValue(mockResponse)

    render(
      <SearchBox
        isVisible={true}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
      />,
      { wrapper: createWrapper },
    )

    const input = screen.getByPlaceholderText(addressOnlyPlaceholder)
    fireEvent.focus(input)
    await user.type(input, 'Test')

    await waitFor(() => {
      expect(
        screen.getByText('Lat: -22.906800, Lon: -43.172901'),
      ).toBeInTheDocument()
    })
  })

  it('should handle empty suggestions gracefully', async () => {
    const user = userEvent.setup()
    const mockResponse: FeatureCollection = {
      type: 'FeatureCollection',
      features: [],
    }
    mockGetPlaces.mockResolvedValue(mockResponse)

    render(
      <SearchBox
        isVisible={true}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
      />,
      { wrapper: createWrapper },
    )

    const input = screen.getByPlaceholderText(addressOnlyPlaceholder)
    fireEvent.focus(input)
    await user.type(input, 'NonExistentAddress')

    await waitFor(() => {
      // Não deve mostrar nenhuma sugestão
      expect(screen.queryByText(/Lat:/)).not.toBeInTheDocument()
      expect(screen.queryByText(/Lon:/)).not.toBeInTheDocument()
    })
  })

  it('should clear suggestions when clicking X button', async () => {
    const user = userEvent.setup()
    const mockResponse: FeatureCollection = {
      type: 'FeatureCollection',
      features: mockSuggestions,
    }
    mockGetPlaces.mockResolvedValue(mockResponse)

    render(
      <SearchBox
        isVisible={true}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
      />,
      { wrapper: createWrapper },
    )

    const input = screen.getByPlaceholderText(addressOnlyPlaceholder)
    const clearButton = screen.getByRole('button', { name: 'Limpar busca' })

    fireEvent.focus(input)
    await user.type(input, 'Rua Cândida')

    await waitFor(() => {
      expect(
        screen.getByText('Lat: -22.906800, Lon: -43.172900'),
      ).toBeInTheDocument()
    })

    // Clica no botão X
    await user.click(clearButton)

    // Verifica se setIsVisible foi chamado com false
    expect(mockSetIsVisible).toHaveBeenCalledWith(false)
  })

  it('uses address-only placeholder when no equipment props are passed and equipment placeholder when they are', () => {
    const { rerender } = render(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
      />,
      { wrapper: createWrapper },
    )

    expect(
      screen.getByPlaceholderText(addressOnlyPlaceholder),
    ).toBeInTheDocument()
    expect(
      screen.queryByPlaceholderText(defaultPlaceholder),
    ).not.toBeInTheDocument()

    rerender(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
        radars={[]}
      />,
    )

    expect(screen.getByPlaceholderText(defaultPlaceholder)).toBeInTheDocument()
  })

  it('shows clear button after selecting equipment, clears all state, and restores focus to input', async () => {
    const user = userEvent.setup()
    render(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
        setSelectedCamera={mockSetSelectedCamera}
        radars={[equipment]}
      />,
      { wrapper: createWrapper },
    )

    const input = screen.getByRole('combobox')
    await user.type(input, '2573')
    await user.click(
      screen.getByRole('option', { name: /0002573 · LPR · CETRIO/ }),
    )

    expect(input).toHaveValue('0002573')
    const clearButton = screen.getByRole('button', { name: 'Limpar busca' })
    expect(clearButton).toBeVisible()

    await user.click(clearButton)

    expect(input).toHaveValue('')
    expect(input).toHaveFocus()
    expect(mockSetAddressMarker).toHaveBeenLastCalledWith(null)
    expect(mockSetIsVisible).toHaveBeenLastCalledWith(false)
    expect(
      screen.queryByRole('button', { name: 'Limpar busca' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
  })

  it('does not re-query Mapbox after selecting an address', async () => {
    jest.useFakeTimers()
    mockGetPlaces.mockResolvedValue({
      type: 'FeatureCollection',
      features: mockSuggestions,
    })
    const { unmount } = render(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
      />,
      { wrapper: createWrapper },
    )

    try {
      const input = screen.getByPlaceholderText(addressOnlyPlaceholder)
      fireEvent.focus(input)
      fireEvent.change(input, { target: { value: 'Avenida Rio' } })
      await act(async () => {
        jest.advanceTimersByTime(400)
      })
      await act(async () => {
        jest.advanceTimersByTime(0)
      })
      expect(mockGetPlaces).toHaveBeenCalledTimes(1)

      const option = await screen.findByRole('option', {
        name: /Avenida Rio Branco, Centro, Rio de Janeiro, Brazil/,
      })
      fireEvent.click(option)

      expect(input).toHaveValue(
        'Avenida Rio Branco, Centro, Rio de Janeiro, Brazil',
      )

      await act(async () => {
        jest.advanceTimersByTime(500)
      })
      expect(mockGetPlaces).toHaveBeenCalledTimes(1)
    } finally {
      unmount()
      jest.useRealTimers()
    }
  })

  it('does not query Mapbox when hiding the equipment layer after selecting an equipment', async () => {
    jest.useFakeTimers()
    const props = {
      isVisible: false,
      setAddressMarker: mockSetAddressMarker,
    }
    const { rerender, unmount } = render(
      <SearchBox
        {...props}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
        setSelectedCamera={mockSetSelectedCamera}
        radars={[equipment]}
        visibleRadars={[equipment]}
      />,
      { wrapper: createWrapper },
    )

    try {
      const input = screen.getByPlaceholderText(defaultPlaceholder)
      fireEvent.focus(input)
      fireEvent.change(input, { target: { value: '2573' } })
      fireEvent.click(
        screen.getByRole('option', { name: /0002573 · LPR · CETRIO/ }),
      )

      rerender(
        <SearchBox
          {...props}
          setIsVisible={mockSetIsVisible}
          setViewport={mockSetViewport}
          setSelectedCamera={mockSetSelectedCamera}
          radars={[equipment]}
          visibleRadars={[]}
        />,
      )

      await act(async () => {
        jest.advanceTimersByTime(500)
      })
      expect(mockGetPlaces).not.toHaveBeenCalled()
    } finally {
      unmount()
      jest.useRealTimers()
    }
  })

  it('shows loading status while searching addresses and ignores AbortSignal cancellation without error message', async () => {
    jest.useFakeTimers()
    const consoleErrorSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    let rejectFirst!: (reason?: unknown) => void
    let capturedFirstSignal: AbortSignal | undefined
    mockGetPlaces
      .mockImplementationOnce((_query, signalOrOptions) => {
        capturedFirstSignal =
          signalOrOptions instanceof AbortSignal
            ? signalOrOptions
            : signalOrOptions?.signal
        return new Promise((_resolve, reject) => {
          rejectFirst = reject
        })
      })
      .mockResolvedValueOnce({
        type: 'FeatureCollection',
        features: mockSuggestions,
      })

    const { unmount } = render(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
      />,
      { wrapper: createWrapper },
    )

    try {
      const input = screen.getByPlaceholderText(addressOnlyPlaceholder)
      fireEvent.focus(input)
      fireEvent.change(input, { target: { value: 'Rua A' } })

      await act(async () => {
        jest.advanceTimersByTime(400)
      })

      const status = screen.getByRole('status')
      expect(status).toHaveTextContent('Buscando endereços...')
      expect(
        screen.getByRole('listbox', { hidden: true }).contains(status),
      ).toBe(false)
      expect(capturedFirstSignal?.aborted).toBe(false)

      fireEvent.change(input, { target: { value: 'Rua B' } })
      expect(capturedFirstSignal?.aborted).toBe(true)

      await act(async () => {
        rejectFirst(
          Object.assign(new Error('canceled'), {
            name: 'CanceledError',
            code: 'ERR_CANCELED',
          }),
        )
      })

      expect(
        screen.queryByText(
          'Não foi possível buscar endereços. Tente novamente.',
        ),
      ).not.toBeInTheDocument()
      expect(consoleErrorSpy).not.toHaveBeenCalled()

      await act(async () => {
        jest.advanceTimersByTime(400)
      })
      await act(async () => {
        jest.advanceTimersByTime(0)
      })

      expect(
        await screen.findByText(
          'Avenida Rio Branco, Centro, Rio de Janeiro, Brazil',
        ),
      ).toBeVisible()
      expect(
        screen.queryByText('Buscando endereços...'),
      ).not.toBeInTheDocument()
    } finally {
      consoleErrorSpy.mockRestore()
      unmount()
      jest.useRealTimers()
    }
  })

  it('supports keyboard navigation (ArrowDown, ArrowUp, Escape, Enter) for multiple equipment matches', async () => {
    const user = userEvent.setup()
    const secondRadar: CollectionPoint = {
      ...equipment,
      company: 'CIVITAS',
      latitude: -22.91,
      longitude: -43.21,
    }
    render(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
        setSelectedCamera={mockSetSelectedCamera}
        radars={[equipment, secondRadar]}
      />,
      { wrapper: createWrapper },
    )

    const input = screen.getByRole('combobox')
    await user.type(input, '2573')

    const listbox = screen.getByRole('listbox')
    expect(input).toHaveAttribute('aria-controls', listbox.id)
    expect(input).toHaveAttribute('aria-expanded', 'true')

    await user.keyboard('{ArrowDown}')
    const options = screen.getAllByRole('option')
    expect(options[0]).toHaveAttribute('aria-selected', 'true')
    expect(options[0]).toHaveClass('bg-accent')
    expect(input).toHaveAttribute('aria-activedescendant', options[0].id)

    await user.keyboard('{ArrowDown}')
    expect(options[1]).toHaveAttribute('aria-selected', 'true')
    expect(input).toHaveAttribute('aria-activedescendant', options[1].id)

    await user.keyboard('{ArrowDown}')
    expect(options[0]).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{ArrowUp}')
    expect(options[1]).toHaveAttribute('aria-selected', 'true')

    await user.keyboard('{Escape}')
    expect(input).toHaveAttribute('aria-expanded', 'false')
    expect(listbox).toHaveClass('hidden')

    await user.tab()
    expect(screen.getByRole('button', { name: 'Limpar busca' })).toHaveFocus()
    expect(input).toHaveAttribute('aria-expanded', 'false')
    expect(listbox).toHaveClass('hidden')

    await user.tab({ shift: true })
    expect(input).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(input).toHaveAttribute('aria-expanded', 'false')
    await user.keyboard('{ArrowDown}')
    expect(input).toHaveAttribute('aria-expanded', 'true')
    const reopenedOptions = screen.getAllByRole('option')
    expect(reopenedOptions[0]).toHaveAttribute('aria-selected', 'true')

    await user.keyboard('{ArrowDown}{Enter}')
    expect(mockSetViewport).toHaveBeenCalledWith({
      zoom: 18,
      longitude: secondRadar.longitude,
      latitude: secondRadar.latitude,
    })
    expect(mockSetRadarInfoMode).toHaveBeenCalledWith(secondRadar)
  })

  it('supports keyboard navigation and Enter selection for single and multiple addresses', async () => {
    const user = userEvent.setup()
    const onSubmit = jest.fn()
    mockGetPlaces.mockResolvedValueOnce({
      type: 'FeatureCollection',
      features: [mockSuggestions[0]],
    })

    const { rerender } = render(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
        onSubmit={onSubmit}
      />,
      { wrapper: createWrapper },
    )

    const input = screen.getByRole('combobox')
    await user.type(input, 'Avenida')
    expect(
      await screen.findByRole('option', {
        name: /Avenida Rio Branco, Centro, Rio de Janeiro, Brazil/,
      }),
    ).toBeVisible()

    await user.keyboard('{Enter}')
    expect(mockSetViewport).toHaveBeenCalledWith({
      zoom: 14.15,
      longitude: -43.1729,
      latitude: -22.9068,
    })
    expect(mockSetAddressMarker).toHaveBeenCalledWith({
      longitude: -43.1729,
      latitude: -22.9068,
    })
    expect(mockSetIsVisible).toHaveBeenCalledWith(true)
    expect(onSubmit).not.toHaveBeenCalled()

    jest.clearAllMocks()
    mockGetPlaces.mockResolvedValueOnce({
      type: 'FeatureCollection',
      features: mockSuggestions,
    })
    rerender(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
        onSubmit={onSubmit}
      />,
    )

    await user.clear(input)
    await user.type(input, 'Centro')
    const options = await screen.findAllByRole('option')
    expect(options).toHaveLength(2)

    await user.keyboard('{Enter}')
    expect(mockSetViewport).not.toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole('listbox')).not.toHaveClass('hidden')

    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(mockSetViewport).toHaveBeenCalledWith({
      zoom: 14.15,
      longitude: -43.173,
      latitude: -22.9069,
    })
    expect(mockSetAddressMarker).toHaveBeenCalledWith({
      longitude: -43.173,
      latitude: -22.9069,
    })
  })

  it('uses geometry.coordinates fallback and filters out features with invalid NaN coordinates', async () => {
    const user = userEvent.setup()
    mockGetPlaces.mockResolvedValue({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {
            full_address: 'Endereço inválido',
            coordinates: { latitude: Number.NaN, longitude: -43.2 },
          },
          geometry: {
            type: 'Point',
            coordinates: [Number.NaN, -22.9],
          },
        },
        {
          type: 'Feature',
          properties: {
            full_address: 'Endereço via geometry',
          },
          geometry: {
            type: 'Point',
            coordinates: [-43.25, -22.91],
          },
        },
        {
          type: 'Feature',
          properties: {
            full_address: '  ',
            name: 'Praça fallback',
            coordinates: {
              latitude: null,
              longitude: '',
            } as unknown as { latitude: number; longitude: number },
          },
          geometry: {
            type: 'Point',
            coordinates: [-43.189, -22.905],
          },
        },
      ],
    })

    render(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
      />,
      { wrapper: createWrapper },
    )

    const input = screen.getByRole('combobox')
    await user.type(input, 'Teste')

    expect(
      await screen.findByRole('option', { name: /Endereço via geometry/ }),
    ).toBeVisible()
    expect(screen.getByRole('option', { name: /Praça fallback/ })).toBeVisible()
    expect(screen.queryByText(/Endereço inválido/)).not.toBeInTheDocument()
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('option', { name: /Endereço via geometry/ }),
    )
    expect(mockSetViewport).toHaveBeenCalledWith({
      zoom: 14.15,
      longitude: -43.25,
      latitude: -22.91,
    })
    expect(mockSetAddressMarker).toHaveBeenCalledWith({
      longitude: -43.25,
      latitude: -22.91,
    })

    await user.clear(input)
    await user.type(input, 'Praça')
    await user.click(
      await screen.findByRole('option', { name: /Praça fallback/ }),
    )
    expect(mockSetViewport).toHaveBeenLastCalledWith({
      zoom: 14.15,
      longitude: -43.189,
      latitude: -22.905,
    })
    expect(mockSetAddressMarker).toHaveBeenLastCalledWith({
      longitude: -43.189,
      latitude: -22.905,
    })
  })

  it('applies coincident point offsets when only visibleRadars is provided and avoids recomputing offsets on typing', async () => {
    const user = userEvent.setup()
    const firstRadar: CollectionPoint = {
      ...equipment,
      company: 'CETRIO',
    }
    const secondRadar: CollectionPoint = {
      ...equipment,
      company: 'CIVITAS',
    }

    render(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
        setSelectedCamera={mockSetSelectedCamera}
        visibleRadars={[firstRadar, secondRadar]}
      />,
      { wrapper: createWrapper },
    )

    jest.mocked(getCoincidentPointOffsets).mockClear()
    const input = screen.getByRole('combobox')
    await user.type(input, '2573')
    expect(getCoincidentPointOffsets).not.toHaveBeenCalled()

    await user.click(
      screen.getByRole('option', { name: /0002573 · LPR · CIVITAS/ }),
    )

    expect(mockSetViewport).toHaveBeenCalledTimes(1)
    const viewportCall = mockSetViewport.mock.calls[0][0]
    expect(viewportCall.zoom).toBe(18)
    expect(viewportCall.longitude).toBeCloseTo(-43.19999, 8)
    expect(viewportCall.latitude).toBeCloseTo(-22.90001, 8)
  })

  it('displays error status outside listbox when address search fails', async () => {
    const consoleErrorSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    const user = userEvent.setup()
    mockGetPlaces.mockRejectedValueOnce(new Error('Network error'))

    try {
      render(
        <SearchBox
          isVisible={false}
          setAddressMarker={mockSetAddressMarker}
          setIsVisible={mockSetIsVisible}
          setViewport={mockSetViewport}
        />,
        { wrapper: createWrapper },
      )

      const input = screen.getByRole('combobox')
      await user.type(input, 'Rua com erro')

      const status = await screen.findByText(
        'Não foi possível buscar endereços. Tente novamente.',
      )
      expect(status).toHaveAttribute('role', 'status')
      expect(input).toHaveAttribute('aria-expanded', 'false')
      expect(
        screen.getByRole('listbox', { hidden: true }).contains(status),
      ).toBe(false)
    } finally {
      consoleErrorSpy.mockRestore()
    }
  })

  it('reuses cached geocoding results without calling getPlaces twice for repeated searches', async () => {
    jest.useFakeTimers()
    mockGetPlaces.mockResolvedValue({
      type: 'FeatureCollection',
      features: mockSuggestions,
    })

    const { unmount } = render(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
      />,
      { wrapper: createWrapper },
    )

    try {
      const input = screen.getByRole('combobox')
      fireEvent.focus(input)
      fireEvent.change(input, { target: { value: 'Avenida Cache' } })

      await act(async () => {
        jest.advanceTimersByTime(400)
      })
      await act(async () => {
        jest.advanceTimersByTime(0)
      })

      expect(mockGetPlaces).toHaveBeenCalledTimes(1)
      expect(
        screen.getByText(mockSuggestions[0].properties!.full_address),
      ).toBeVisible()

      fireEvent.change(input, { target: { value: '' } })
      await act(async () => {
        jest.advanceTimersByTime(400)
      })
      expect(
        screen.queryByText(mockSuggestions[0].properties!.full_address),
      ).not.toBeInTheDocument()

      fireEvent.change(input, { target: { value: 'Avenida Cache' } })
      await act(async () => {
        jest.advanceTimersByTime(400)
      })
      await act(async () => {
        jest.advanceTimersByTime(0)
      })

      expect(mockGetPlaces).toHaveBeenCalledTimes(1)
      expect(
        screen.getByText(mockSuggestions[0].properties!.full_address),
      ).toBeVisible()
    } finally {
      unmount()
      jest.useRealTimers()
    }
  })

  it('forwards proximity from getProximity to getPlaces without breaking memoization', async () => {
    jest.useFakeTimers()
    mockGetPlaces.mockResolvedValue({
      type: 'FeatureCollection',
      features: mockSuggestions,
    })
    const getProximity = jest.fn((): [number, number] => [-43.1924, -22.9123])

    const { rerender, unmount } = render(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
        getProximity={getProximity}
      />,
      { wrapper: createWrapper },
    )

    try {
      const input = screen.getByRole('combobox')
      fireEvent.focus(input)
      fireEvent.change(input, { target: { value: 'Rua do Catete' } })

      await act(async () => {
        jest.advanceTimersByTime(400)
      })
      await act(async () => {
        jest.advanceTimersByTime(0)
      })

      expect(getProximity).toHaveBeenCalledTimes(1)
      expect(mockGetPlaces).toHaveBeenCalledWith('Rua do Catete', {
        signal: expect.any(AbortSignal),
        proximity: [-43.1924, -22.9123],
      })

      rerender(
        <SearchBox
          isVisible={false}
          setAddressMarker={mockSetAddressMarker}
          setIsVisible={mockSetIsVisible}
          setViewport={mockSetViewport}
          getProximity={getProximity}
        />,
      )
      expect(mockGetPlaces).toHaveBeenCalledTimes(1)
    } finally {
      unmount()
      jest.useRealTimers()
    }
  })

  it('uses responsive w-full layout, preserves Card rounded corners, and applies accessible focus and active contrast styles', async () => {
    const user = userEvent.setup()
    mockGetPlaces.mockResolvedValueOnce({
      type: 'FeatureCollection',
      features: mockSuggestions,
    })

    const { container } = render(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
      />,
      { wrapper: createWrapper },
    )

    const card = container.firstChild as HTMLElement
    expect(card).toHaveClass('w-full')
    expect(card).not.toHaveClass('w-[21.125rem]')
    expect(card).not.toHaveClass('rounded-b-none')

    const input = screen.getByRole('combobox')
    const inputContainer = input.parentElement as HTMLElement
    expect(inputContainer).toHaveClass(
      'w-full',
      '[&:has(>input:focus-visible)]:ring-2',
      '[&:has(>input:focus-visible)]:ring-ring',
    )

    await user.type(input, 'Avenida')
    const options = await screen.findAllByRole('option')
    expect(card).not.toHaveClass('rounded-b-none')

    const firstSubtitle = options[0].querySelectorAll('span')[1]
    expect(options[0].querySelectorAll('span')[0]).toHaveClass(
      'text-sm',
      'font-medium',
      'break-words',
    )
    expect(firstSubtitle).toHaveClass('text-foreground/75')

    await user.keyboard('{ArrowDown}')
    expect(options[0]).toHaveClass('bg-accent', 'text-accent-foreground')
    expect(firstSubtitle).toHaveClass('text-accent-foreground/90')
  })

  it('reuses cache within the same 2-decimal proximity bucket and refetches for a different bucket', async () => {
    jest.useFakeTimers()
    mockGetPlaces.mockResolvedValue({
      type: 'FeatureCollection',
      features: mockSuggestions,
    })
    let currentProximity: [number, number] = [-43.1924, -22.9123]
    const getProximity = jest.fn(() => currentProximity)

    const { unmount } = render(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
        getProximity={getProximity}
      />,
      { wrapper: createWrapper },
    )

    try {
      const input = screen.getByRole('combobox')
      fireEvent.focus(input)
      fireEvent.change(input, { target: { value: 'Rua Bucket' } })
      await act(async () => {
        jest.advanceTimersByTime(400)
      })
      await act(async () => {
        jest.advanceTimersByTime(0)
      })
      expect(mockGetPlaces).toHaveBeenCalledTimes(1)

      fireEvent.change(input, { target: { value: '' } })
      await act(async () => {
        jest.advanceTimersByTime(400)
      })

      currentProximity = [-43.1911, -22.9149]
      fireEvent.change(input, { target: { value: 'Rua Bucket' } })
      await act(async () => {
        jest.advanceTimersByTime(400)
      })
      await act(async () => {
        jest.advanceTimersByTime(0)
      })
      expect(mockGetPlaces).toHaveBeenCalledTimes(1)

      fireEvent.change(input, { target: { value: '' } })
      await act(async () => {
        jest.advanceTimersByTime(400)
      })

      currentProximity = [-43.36, -23.0]
      fireEvent.change(input, { target: { value: 'Rua Bucket' } })
      await act(async () => {
        jest.advanceTimersByTime(400)
      })
      await act(async () => {
        jest.advanceTimersByTime(0)
      })
      expect(mockGetPlaces).toHaveBeenCalledTimes(2)
      expect(mockGetPlaces).toHaveBeenLastCalledWith('Rua Bucket', {
        signal: expect.any(AbortSignal),
        proximity: [-43.36, -23.0],
      })
    } finally {
      unmount()
      jest.useRealTimers()
    }
  })

  it('does not call getProximity when reverse geocoding coordinates', async () => {
    jest.mocked(getReversePlaces).mockResolvedValueOnce({
      type: 'FeatureCollection',
      features: mockSuggestions,
    })
    const getProximity = jest.fn((): [number, number] => [-43.1924, -22.9123])

    render(
      <SearchBox
        isVisible={false}
        setAddressMarker={mockSetAddressMarker}
        setIsVisible={mockSetIsVisible}
        setViewport={mockSetViewport}
        getProximity={getProximity}
      />,
      { wrapper: createWrapper },
    )

    const input = screen.getByRole('combobox')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: '-22.9068, -43.1729' } })

    expect(
      await screen.findByText(mockSuggestions[0].properties!.full_address),
    ).toBeVisible()
    expect(getProximity).not.toHaveBeenCalled()
    expect(mockGetPlaces).not.toHaveBeenCalled()
  })

  it('does not query Mapbox in the background after blur when hiding the equipment layer', async () => {
    jest.useFakeTimers()
    const baseProps = {
      isVisible: false,
      setAddressMarker: mockSetAddressMarker,
      setIsVisible: mockSetIsVisible,
      setViewport: mockSetViewport,
      radars: [equipment],
    }
    const { rerender, unmount } = render(
      <SearchBox {...baseProps} visibleRadars={[equipment]} />,
      { wrapper: createWrapper },
    )

    try {
      const input = screen.getByRole('combobox')
      fireEvent.focus(input)
      fireEvent.change(input, { target: { value: '2573' } })
      expect(screen.getByText('Equipamentos (1)')).toBeVisible()

      fireEvent.blur(input)

      rerender(<SearchBox {...baseProps} visibleRadars={[]} />)

      await act(async () => {
        jest.advanceTimersByTime(500)
      })
      expect(mockGetPlaces).not.toHaveBeenCalled()
    } finally {
      unmount()
      jest.useRealTimers()
    }
  })
})
