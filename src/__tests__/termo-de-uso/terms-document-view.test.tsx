import { fireEvent, render, screen, within } from '@testing-library/react'
import React from 'react'

import { TermsDocumentView } from '@/components/terms/terms-document-view'

const FULL_SHA256 =
  'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'

describe('TermsDocumentView', () => {
  it('renders title, subtitle, official kicker, and short SHA-256 badge with copy action', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    render(
      <TermsDocumentView
        title="Termo de Uso da Plataforma CIVITAS"
        subtitle="Condições gerais de acesso e responsabilidade."
        version="2.1.0"
        effectiveLabel="Vigente a partir de 01/12/2026"
        contentMarkdown="## 1. Objeto\nTexto de teste."
        contentSha256={FULL_SHA256}
      />,
    )

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Termo de Uso da Plataforma CIVITAS',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Condições gerais de acesso e responsabilidade.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Documento Oficial • Município do Rio de Janeiro'),
    ).toBeInTheDocument()
    expect(screen.getByText('SHA-256: ba7816bf…15ad')).toBeInTheDocument()

    const copyButton = screen.getByRole('button', {
      name: /copiar hash sha-256 completo/i,
    })
    fireEvent.click(copyButton)
    expect(writeText).toHaveBeenCalledWith(FULL_SHA256)
  })

  it('renders previewBadgeLabel when contentSha256 is null', () => {
    render(
      <TermsDocumentView
        title="Rascunho do Termo"
        version="3.0.0"
        effectiveLabel="Pré-visualização de rascunho"
        contentMarkdown="## 1. Introdução\nConteúdo em edição."
        contentSha256={null}
        previewBadgeLabel="Rascunho sem publicação"
      />,
    )

    expect(screen.getByText('Rascunho sem publicação')).toBeInTheDocument()
    expect(screen.queryByText(/SHA-256:/)).not.toBeInTheDocument()
  })

  it('builds TOC items for each H2 including duplicate headings and binds matching IDs on rendered H2s even in StrictMode', () => {
    const markdown = [
      '## 1. Objeto',
      'Primeiro bloco.',
      '### 1.1 Subtítulo fora do sumário',
      'Segundo parágrafo.',
      '## 1. Objeto',
      'Bloco duplicado.',
      '## Disposições Finais',
      'Encerramento.',
    ].join('\n\n')

    const { container } = render(
      <React.StrictMode>
        <TermsDocumentView
          title="Termo de Uso"
          version="1.0.0"
          effectiveLabel="Vigente"
          contentMarkdown={markdown}
          contentSha256={FULL_SHA256}
        />
      </React.StrictMode>,
    )

    const desktopAside = screen.getByRole('complementary', {
      name: /sumário do documento/i,
    })
    expect(within(desktopAside).getByText('SUMÁRIO')).toBeInTheDocument()
    expect(within(desktopAside).getByText('3')).toBeInTheDocument()

    const tocLinks = within(desktopAside).getAllByRole('link')
    expect(tocLinks.map((el) => el.getAttribute('href'))).toEqual([
      '#1-objeto',
      '#1-objeto-2',
      '#disposicoes-finais',
    ])
    expect(tocLinks.map((el) => el.textContent?.trim())).toEqual([
      '1. Objeto',
      '1. Objeto',
      'Disposições Finais',
    ])

    const renderedH2s = Array.from(container.querySelectorAll('article h2'))
    expect(renderedH2s).toHaveLength(3)
    expect(renderedH2s.map((h2) => h2.getAttribute('id'))).toEqual([
      '1-objeto',
      '1-objeto-2',
      'disposicoes-finais',
    ])

    expect(
      screen.getByRole('button', {
        name: /Sumário do documento \(3 seções\)/i,
      }),
    ).toBeInTheDocument()
  })

  it('renders GFM tables with table, thead, and tbody', () => {
    const markdown = [
      '## Histórico de Versões',
      '',
      '| Versão | Data | Alterações |',
      '| --- | --- | --- |',
      '| 1.0.0 | 01/01/2026 | Versão inicial |',
      '| 2.0.0 | 01/12/2026 | Adequação LGPD |',
    ].join('\n')

    const { container } = render(
      <TermsDocumentView
        title="Termo"
        version="2.0.0"
        effectiveLabel="Vigente"
        contentMarkdown={markdown}
        contentSha256={FULL_SHA256}
      />,
    )

    const table = container.querySelector('table')
    expect(table).toBeInTheDocument()
    expect(table?.querySelector('thead')).toBeInTheDocument()
    expect(table?.querySelector('tbody')).toBeInTheDocument()
    expect(screen.getByText('Alterações')).toBeInTheDocument()
    expect(screen.getByText('Adequação LGPD')).toBeInTheDocument()
  })

  it('prevents XSS and tracking beacons by blocking raw HTML and markdown images from creating script or img elements', () => {
    const xssPayload = [
      '<script>window.__xss=1</script><img src=x onerror="window.__xss=2">',
      '',
      '![pixel](https://example.com/p.png)',
      '![x](javascript:alert(1))',
    ].join('\n')

    const { container } = render(
      <TermsDocumentView
        title="Termo Seguro"
        version="1.0.0"
        effectiveLabel="Vigente"
        contentMarkdown={`## Segurança\n\n${xssPayload}`}
        contentSha256={FULL_SHA256}
      />,
    )

    expect(container.querySelector('script')).toBeNull()
    expect(container.querySelector('img')).toBeNull()
    expect((window as unknown as { __xss?: number }).__xss).toBeUndefined()
    expect(container.textContent).toContain('<script>window.__xss=1</script>')
    expect(container.textContent).toContain(
      '<img src=x onerror="window.__xss=2">',
    )
    expect(screen.getByText('pixel').tagName).toBe('SPAN')
    expect(screen.getByText('x').tagName).toBe('SPAN')
  })

  it('sanitizes unsafe link schemes and configures safe external and internal links', () => {
    const markdown = [
      '## Links',
      '',
      '[clique](javascript:alert(1))',
      '[dados](data:text/html,<script>1</script>)',
      '[protocolo](//evil.example/phish)',
      '[externo](https://prefeitura.rio/civitas)',
      '[interno](/privacidade)',
      '[email](mailto:civitas@prefeitura.rio)',
    ].join('\n')

    const { container } = render(
      <TermsDocumentView
        title="Termo Links"
        version="1.0.0"
        effectiveLabel="Vigente"
        contentMarkdown={markdown}
        contentSha256={FULL_SHA256}
      />,
    )

    expect(container.querySelector('a[href^="javascript:"]')).toBeNull()
    expect(container.querySelector('a[href^="data:"]')).toBeNull()
    expect(container.querySelector('a[href^="//"]')).toBeNull()

    const unsafeText = screen.getByText('clique')
    expect(unsafeText.tagName).toBe('SPAN')
    expect(unsafeText.closest('a')).toBeNull()

    const externalLink = screen.getByRole('link', { name: 'externo' })
    expect(externalLink).toHaveAttribute(
      'href',
      'https://prefeitura.rio/civitas',
    )
    expect(externalLink).toHaveAttribute('target', '_blank')
    expect(externalLink).toHaveAttribute('rel', 'noopener noreferrer')

    const internalLink = screen.getByRole('link', { name: 'interno' })
    expect(internalLink).toHaveAttribute('href', '/privacidade')
    expect(internalLink).not.toHaveAttribute('target', '_blank')

    const mailLink = screen.getByRole('link', { name: 'email' })
    expect(mailLink).toHaveAttribute('href', 'mailto:civitas@prefeitura.rio')
    expect(mailLink).not.toHaveAttribute('target', '_blank')
  })

  it('attaches endRef sentinel and renders print footer with version, effectiveLabel, full SHA-256, and acceptedAt', () => {
    const endRef = React.createRef<HTMLDivElement>()

    render(
      <TermsDocumentView
        title="Termo Oficial"
        version="2.4.0"
        effectiveLabel="Vigente desde 05/12/2026"
        contentMarkdown="## 1. Disposições\nConteúdo final."
        contentSha256={FULL_SHA256}
        acceptedAt="2026-12-05T15:30:00Z"
        endRef={endRef}
      />,
    )

    expect(endRef.current).toBeInstanceOf(HTMLDivElement)

    const printFooter = screen.getByTestId('terms-print-footer')
    expect(printFooter).toHaveClass('hidden', 'print:block')
    expect(printFooter).toHaveTextContent('2.4.0')
    expect(printFooter).toHaveTextContent('Vigente desde 05/12/2026')
    expect(printFooter).toHaveTextContent(FULL_SHA256)
    expect(printFooter).toHaveTextContent('05/12/2026')
    expect(printFooter).toHaveTextContent('12:30')
  })

  it('tracks multi-event IntersectionObserver transitions including scroll-up fallback and scopes mobile close-before-scroll', () => {
    jest.useFakeTimers()
    let observerCallback: IntersectionObserverCallback | null = null
    const observe = jest.fn()
    const disconnect = jest.fn()
    const originalIntersectionObserver = globalThis.IntersectionObserver

    globalThis.IntersectionObserver = jest.fn((cb) => {
      observerCallback = cb
      return {
        observe,
        unobserve: jest.fn(),
        disconnect,
        takeRecords: jest.fn(() => []),
        root: null,
        rootMargin: '',
        thresholds: [],
      }
    }) as unknown as typeof IntersectionObserver

    try {
      const markdown = [
        '## 1. Início',
        'Texto 1.',
        '## 2. Regras',
        'Texto 2.',
        '## 3. Fim',
        'Texto 3.',
      ].join('\n\n')

      const { container } = render(
        <div>
          <div id="1-inicio" data-testid="external-collision" />
          <TermsDocumentView
            title="Termo Interativo"
            version="1.0.0"
            effectiveLabel="Vigente"
            contentMarkdown={markdown}
            contentSha256={FULL_SHA256}
          />
        </div>,
      )

      expect(observe).toHaveBeenCalledTimes(3)

      const firstHeading = container.querySelector(
        'article h2#\\31 -inicio',
      ) as HTMLElement
      const secondHeading = container.querySelector(
        'article h2#\\32 -regras',
      ) as HTMLElement
      const thirdHeading = container.querySelector(
        'article h2#\\33 -fim',
      ) as HTMLElement
      expect(firstHeading).not.toBeNull()
      expect(secondHeading).not.toBeNull()
      expect(thirdHeading).not.toBeNull()

      const desktopAside = screen.getByRole('complementary', {
        name: /sumário do documento/i,
      })

      // 1) Initial intersection on H2_1
      React.act(() => {
        observerCallback?.(
          [
            {
              isIntersecting: true,
              target: firstHeading,
            } as unknown as IntersectionObserverEntry,
          ],
          {} as IntersectionObserver,
        )
      })
      expect(
        within(desktopAside).getByRole('link', { name: '1. Início' }),
      ).toHaveAttribute('aria-current', 'true')

      // 2) H2_2 enters while H2_1 remains intersecting -> stays on H2_1
      React.act(() => {
        observerCallback?.(
          [
            {
              isIntersecting: true,
              target: secondHeading,
            } as unknown as IntersectionObserverEntry,
          ],
          {} as IntersectionObserver,
        )
      })
      expect(
        within(desktopAside).getByRole('link', { name: '1. Início' }),
      ).toHaveAttribute('aria-current', 'true')

      // 3) H2_1 exits top -> persistent visibleIds still contains H2_2 -> advances to H2_2
      React.act(() => {
        observerCallback?.(
          [
            {
              isIntersecting: false,
              target: firstHeading,
            } as unknown as IntersectionObserverEntry,
          ],
          {} as IntersectionObserver,
        )
      })
      expect(
        within(desktopAside).getByRole('link', { name: '2. Regras' }),
      ).toHaveAttribute('aria-current', 'true')

      // 4) Scroll up: H2_2 exits bottom so visibleIds becomes empty; H2_1 is above rootTop (top=-120), H2_2/H2_3 below
      firstHeading.getBoundingClientRect = () => ({ top: -120 }) as DOMRect
      secondHeading.getBoundingClientRect = () => ({ top: 320 }) as DOMRect
      thirdHeading.getBoundingClientRect = () => ({ top: 720 }) as DOMRect

      React.act(() => {
        observerCallback?.(
          [
            {
              isIntersecting: false,
              target: secondHeading,
            } as unknown as IntersectionObserverEntry,
          ],
          {} as IntersectionObserver,
        )
      })
      expect(
        within(desktopAside).getByRole('link', { name: '1. Início' }),
      ).toHaveAttribute('aria-current', 'true')

      // 5) Mobile collapsible: focus ring, closes before scrolling, and scrolls scoped article h2 (not external div)
      const externalEl = screen.getByTestId('external-collision')
      const externalScrollSpy = jest.fn()
      const articleHeadingScrollSpy = jest.fn()
      externalEl.scrollIntoView = externalScrollSpy
      firstHeading.scrollIntoView = articleHeadingScrollSpy

      const mobileTrigger = screen.getByRole('button', {
        name: /Sumário do documento \(3 seções\)/i,
      })
      fireEvent.click(mobileTrigger)

      const mobileNav = screen.getByRole('navigation', {
        name: /sumário móvel/i,
      })
      const mobileLink = within(mobileNav).getByRole('link', {
        name: '1. Início',
      })
      expect(mobileLink).toHaveClass(
        'focus-visible:outline-none',
        'focus-visible:ring-2',
        'focus-visible:ring-ring',
      )

      fireEvent.click(mobileLink)
      expect(mobileTrigger).toHaveAttribute('aria-expanded', 'false')
      expect(articleHeadingScrollSpy).not.toHaveBeenCalled()

      React.act(() => {
        jest.advanceTimersByTime(320)
      })
      expect(articleHeadingScrollSpy).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'start',
      })
      expect(externalScrollSpy).not.toHaveBeenCalled()
    } finally {
      globalThis.IntersectionObserver = originalIntersectionObserver
      jest.useRealTimers()
    }
  })
})
