import { createHash, webcrypto } from 'node:crypto'

import {
  computeSha256Hex,
  extractTermsToc,
  normalizeCanonicalMarkdown,
  sanitizeTermsHref,
  shortSha256,
  slugifyHeading,
} from '@/lib/terms-of-use/canonical-markdown'

describe('normalizeCanonicalMarkdown', () => {
  it('normalizes unicode NFC, converts CRLF/CR to LF, strips trailing spaces/tabs and trims ends', () => {
    const decomposed = '## A\u0301rea   \r\nLinha 1\t \rLinha 2  \n\n'
    expect(normalizeCanonicalMarkdown(decomposed)).toBe(
      '## \u00c1rea\nLinha 1\nLinha 2',
    )
  })
})

describe('computeSha256Hex', () => {
  it('computes standard SHA-256 hex lowercase after canonicalization', async () => {
    // SHA-256 of "abc" = ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad
    await expect(computeSha256Hex('  \r\nabc  \r\n')).resolves.toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
  })

  it('produces identical hash via pure-TS fallback when crypto.subtle is unavailable', async () => {
    const sample = 'Termo CIVITAS — versão 1.0'
    const expected = createHash('sha256')
      .update(normalizeCanonicalMarkdown(sample), 'utf8')
      .digest('hex')

    const originalCrypto = globalThis.crypto
    Object.defineProperty(globalThis, 'crypto', {
      value: undefined,
      configurable: true,
    })
    try {
      await expect(computeSha256Hex(sample)).resolves.toBe(expected)
    } finally {
      Object.defineProperty(globalThis, 'crypto', {
        value: originalCrypto,
        configurable: true,
      })
    }
  })

  it('handles empty and multi-block UTF-8 payloads via pure-TS fallback', async () => {
    const samples = [
      '',
      'a'.repeat(55),
      'a'.repeat(56),
      'a'.repeat(64),
      '## 1. Objeto\nTermo de Uso CIVITAS — Prefeitura do Rio de Janeiro — Política de Privacidade e LGPD (Lei nº 13.709/2018) 🔒.',
    ]

    const originalCrypto = globalThis.crypto
    Object.defineProperty(globalThis, 'crypto', {
      value: {},
      configurable: true,
    })
    try {
      for (const sample of samples) {
        const expected = createHash('sha256')
          .update(normalizeCanonicalMarkdown(sample), 'utf8')
          .digest('hex')
        await expect(computeSha256Hex(sample)).resolves.toBe(expected)
      }
    } finally {
      Object.defineProperty(globalThis, 'crypto', {
        value: originalCrypto,
        configurable: true,
      })
    }
  })

  it('uses WebCrypto subtle.digest when available and matches expected SHA-256', async () => {
    const sample = 'Termo CIVITAS — versão 1.0'
    const expected = createHash('sha256')
      .update(normalizeCanonicalMarkdown(sample), 'utf8')
      .digest('hex')

    const digestSpy = jest.spyOn(webcrypto.subtle, 'digest')
    const originalCrypto = globalThis.crypto
    Object.defineProperty(globalThis, 'crypto', {
      value: webcrypto,
      configurable: true,
    })
    try {
      await expect(computeSha256Hex(sample)).resolves.toBe(expected)
      expect(digestSpy).toHaveBeenCalledTimes(1)
    } finally {
      digestSpy.mockRestore()
      Object.defineProperty(globalThis, 'crypto', {
        value: originalCrypto,
        configurable: true,
      })
    }
  })

  it('falls back to pure-TS SHA-256 when crypto.subtle.digest throws', async () => {
    const sample = 'Termo CIVITAS — fallback on error'
    const expected = createHash('sha256')
      .update(normalizeCanonicalMarkdown(sample), 'utf8')
      .digest('hex')

    const originalCrypto = globalThis.crypto
    Object.defineProperty(globalThis, 'crypto', {
      value: {
        subtle: {
          digest: jest
            .fn()
            .mockRejectedValue(new Error('SubtleCrypto unsupported')),
        },
      },
      configurable: true,
    })
    try {
      await expect(computeSha256Hex(sample)).resolves.toBe(expected)
    } finally {
      Object.defineProperty(globalThis, 'crypto', {
        value: originalCrypto,
        configurable: true,
      })
    }
  })
})

describe('slugifyHeading', () => {
  it('removes accents, lowercases and normalizes separators with fallback', () => {
    expect(slugifyHeading('1. Objeto e Aplicação')).toBe('1-objeto-e-aplicacao')
    expect(slugifyHeading('Disposições Finais')).toBe('disposicoes-finais')
    expect(slugifyHeading('!!!')).toBe('secao')
  })
})

describe('extractTermsToc', () => {
  it('extracts H2 headings in order, ignores fenced code blocks, and deduplicates slugs', () => {
    const md = [
      '## 1. Objeto',
      'Texto',
      '### 1.1 Subtítulo ignorado',
      '```md',
      '## Heading falso dentro de código',
      '```',
      '~~~',
      '## Outro heading falso',
      '~~~',
      '## 1. Objeto',
      '## Disposições Finais',
    ].join('\n')

    expect(extractTermsToc(md)).toEqual([
      { id: '1-objeto', title: '1. Objeto' },
      { id: '1-objeto-2', title: '1. Objeto' },
      { id: 'disposicoes-finais', title: 'Disposições Finais' },
    ])
  })

  it('strips simple inline formatting and trailing hashes from H2 headings', () => {
    const md = [
      '# Título principal ignorado',
      '## **Privacidade** e `Dados` *Pessoais* ##',
    ].join('\n')

    expect(extractTermsToc(md)).toEqual([
      {
        id: 'privacidade-e-dados-pessoais',
        title: 'Privacidade e Dados Pessoais',
      },
    ])
  })

  it('avoids duplicate IDs when an explicit numbered heading collides with an auto-suffixed slug', () => {
    const md = ['## Anexo', '## Anexo 2', '## Anexo'].join('\n')

    expect(extractTermsToc(md)).toEqual([
      { id: 'anexo', title: 'Anexo' },
      { id: 'anexo-2', title: 'Anexo 2' },
      { id: 'anexo-3', title: 'Anexo' },
    ])
  })
})

describe('sanitizeTermsHref & shortSha256', () => {
  it('allows http, https, mailto and single-slash relative links and blocks unsafe schemes', () => {
    expect(sanitizeTermsHref('https://civitas.rio/privacidade')).toBe(
      'https://civitas.rio/privacidade',
    )
    expect(sanitizeTermsHref('http://civitas.rio/privacidade')).toBe(
      'http://civitas.rio/privacidade',
    )
    expect(sanitizeTermsHref('mailto:civitas.lgpd@prefeitura.rio')).toBe(
      'mailto:civitas.lgpd@prefeitura.rio',
    )
    expect(sanitizeTermsHref('javascript:alert(1)')).toBeNull()
    expect(sanitizeTermsHref('data:text/html,<script>1</script>')).toBeNull()
    expect(sanitizeTermsHref('//evil.example/phish')).toBeNull()
    expect(sanitizeTermsHref('/\\evil.example/phish')).toBeNull()
    expect(sanitizeTermsHref('///evil.example/phish')).toBeNull()
    expect(sanitizeTermsHref('\\evil.example/phish')).toBeNull()
    expect(sanitizeTermsHref('/privacidade')).toBe('/privacidade')
    expect(sanitizeTermsHref(undefined)).toBeNull()
    expect(sanitizeTermsHref('   ')).toBeNull()
  })

  it('formats 64-char sha256 into short display form and keeps short values intact', () => {
    expect(
      shortSha256(
        'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
      ),
    ).toBe('ba7816bf…15ad')
    expect(shortSha256('abc123')).toBe('abc123')
  })
})
