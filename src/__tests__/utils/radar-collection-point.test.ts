import {
  describeRadarCollectionPoint,
  filterRadarCollectionPoints,
  normalizeRadarCollectionPointCode,
  radarCollectionPointError,
} from '@/utils/radar-collection-point'

const known = new Set(['0000218', '0001171'])

describe('normalizeRadarCollectionPointCode', () => {
  it.each([
    ['218', '0000218'],
    ['0000218', '0000218'],
    ['12a3', '0000123'],
    ['', ''],
    ['abc', ''],
    ['123456789', '1234567'],
  ])('normaliza %p para %p', (input, expected) => {
    expect(normalizeRadarCollectionPointCode(input)).toBe(expected)
  })
})

describe('radarCollectionPointError', () => {
  it('não acusa erro quando a lista ainda não carregou', () => {
    expect(radarCollectionPointError('9999999', null)).toBeNull()
  })

  it('não acusa erro em campo vazio', () => {
    expect(radarCollectionPointError('', known)).toBeNull()
  })

  it('aceita código existente, mesmo sem zeros à esquerda', () => {
    expect(radarCollectionPointError('218', known)).toBeNull()
  })

  it('acusa código inexistente com o código normalizado', () => {
    expect(radarCollectionPointError('9999', known)).toBe(
      'Equipamento 0009999 não encontrado na lista de pontos de coleta.',
    )
  })

  it('ignora código já gravado no serviço', () => {
    expect(radarCollectionPointError('9999999', known, ['9999999'])).toBeNull()
  })
})

describe('filterRadarCollectionPoints', () => {
  const points = [
    { cetRioCode: '0000218', location: 'Av. Brasil', district: 'Bonsucesso' },
    { cetRioCode: '0001171', location: 'Rua São José', district: 'Tijuca' },
  ]

  it('devolve tudo (até o limite) sem termo', () => {
    expect(filterRadarCollectionPoints(points, '')).toEqual({
      items: points,
      total: 2,
    })
  })

  it('encontra pelo código sem zeros à esquerda', () => {
    expect(filterRadarCollectionPoints(points, '218').items).toEqual([
      points[0],
    ])
  })

  it('ignora acentos e caixa ao buscar por local', () => {
    expect(filterRadarCollectionPoints(points, 'sao jose').items).toEqual([
      points[1],
    ])
  })

  it('limita os resultados mas informa o total', () => {
    expect(filterRadarCollectionPoints(points, '', 1)).toEqual({
      items: [points[0]],
      total: 2,
    })
  })
})

describe('describeRadarCollectionPoint', () => {
  it('junta local, bairro e sentido omitindo vazios', () => {
    expect(
      describeRadarCollectionPoint({
        cetRioCode: '1',
        location: 'Av. Brasil',
        district: null,
        direction: 'Centro',
      }),
    ).toBe('Av. Brasil · Centro')
  })
})
