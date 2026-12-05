import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import React from 'react'

import { TermsMarkdownEditor } from '@/app/(app)/configuracoes/termo-de-uso/components/terms-markdown-editor'
import { normalizeCanonicalMarkdown } from '@/lib/terms-of-use/canonical-markdown'

const TOOLBAR_CONTROL_NAMES = [
  'Seção (H2)',
  'Subtítulo (H3)',
  'Negrito',
  'Itálico',
  'Lista',
  'Lista numerada',
  'Tabela',
  'Link',
  'Desfazer',
  'Refazer',
]

beforeAll(() => {
  const emptyRectList = () =>
    ({
      length: 0,
      item: () => null,
      [Symbol.iterator]: function* () {},
    }) as unknown as DOMRectList

  const emptyRect = () =>
    ({
      top: 0,
      left: 0,
      bottom: 0,
      right: 0,
      width: 0,
      height: 0,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect

  if (typeof Range !== 'undefined') {
    if (!Range.prototype.getClientRects) {
      Range.prototype.getClientRects = emptyRectList
    }
    if (!Range.prototype.getBoundingClientRect) {
      Range.prototype.getBoundingClientRect = emptyRect
    }
  }

  if (typeof Element !== 'undefined' && !Element.prototype.getClientRects) {
    Element.prototype.getClientRects = emptyRectList
  }

  if (typeof document !== 'undefined' && !document.elementFromPoint) {
    document.elementFromPoint = () => null
  }
})

afterEach(() => {
  window.getSelection()?.removeAllRanges()
})

describe('TermsMarkdownEditor', () => {
  it('renders accessible toolbar controls and live TOC section count without Tiptap duplicate warnings', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})

    try {
      const markdown = [
        '## 1. Objeto',
        'Primeiro parágrafo.',
        '## 2. Disposições Gerais',
        'Segundo parágrafo.',
      ].join('\n\n')

      render(<TermsMarkdownEditor value={markdown} onChange={jest.fn()} />)

      const toolbar = screen.getByRole('toolbar', {
        name: /ferramentas de formatação/i,
      })
      expect(toolbar).toBeInTheDocument()

      for (const name of TOOLBAR_CONTROL_NAMES) {
        expect(screen.getByRole('button', { name })).toBeInTheDocument()
      }

      // Toggle buttons expose aria-pressed, while non-toggle action buttons omit it
      expect(screen.getByRole('button', { name: 'Negrito' })).toHaveAttribute(
        'aria-pressed',
        'false',
      )
      for (const actionName of ['Tabela', 'Desfazer', 'Refazer']) {
        expect(
          screen.getByRole('button', { name: actionName }),
        ).not.toHaveAttribute('aria-pressed')
      }

      expect(screen.getByText('2 seções no Sumário')).toBeInTheDocument()

      await waitFor(() => {
        expect(document.querySelector('.ProseMirror')).toBeInTheDocument()
      })

      const tiptapWarnings = warnSpy.mock.calls.filter((args) =>
        args.some(
          (arg) =>
            typeof arg === 'string' &&
            (arg.includes('Duplicate extension') || arg.includes('deprecated')),
        ),
      )
      expect(tiptapWarnings).toHaveLength(0)
    } finally {
      warnSpy.mockRestore()
    }
  })

  it('uses singular label when there is 1 section in the TOC', () => {
    render(
      <TermsMarkdownEditor
        value={'## 1. Seção Única\n\nConteúdo.'}
        onChange={jest.fn()}
      />,
    )

    expect(screen.getByText('1 seção no Sumário')).toBeInTheDocument()
  })

  it('loads Markdown with H2, H3, bold, italic, lists, links, and GFM table without losing content', async () => {
    const markdown = [
      '## 1. Objeto',
      '',
      '### 1.1 Escopo de uso',
      '',
      'Texto com **negrito**, *itálico* e [Portal Oficial](/privacidade).',
      '',
      '- Item não ordenado',
      '',
      '1. Item numerado',
      '',
      '| Coluna A | Coluna B |',
      '| --- | --- |',
      '| Dado 1 | Dado 2 |',
    ].join('\n')

    const { container } = render(
      <TermsMarkdownEditor value={markdown} onChange={jest.fn()} />,
    )

    await waitFor(() => {
      expect(container.querySelector('.ProseMirror h2')).toHaveTextContent(
        '1. Objeto',
      )
    })

    const editorRoot = container.querySelector('.ProseMirror') as HTMLElement
    expect(editorRoot.querySelector('h3')).toHaveTextContent(
      '1.1 Escopo de uso',
    )
    expect(editorRoot.querySelector('strong')).toHaveTextContent('negrito')
    expect(editorRoot.querySelector('em')).toHaveTextContent('itálico')

    const link = editorRoot.querySelector('a')
    expect(link).toHaveTextContent('Portal Oficial')
    expect(link).toHaveAttribute('href', '/privacidade')

    expect(editorRoot.querySelector('ul li')).toHaveTextContent(
      'Item não ordenado',
    )
    expect(editorRoot.querySelector('ol li')).toHaveTextContent('Item numerado')

    const table = editorRoot.querySelector('table')
    expect(table).toBeInTheDocument()
    expect(table).toHaveTextContent('Coluna A')
    expect(table).toHaveTextContent('Coluna B')
    expect(table).toHaveTextContent('Dado 1')
    expect(table).toHaveTextContent('Dado 2')
  })

  it('emits normalized canonical markdown via onChange and shows contextual table controls when inside a table', async () => {
    const onChange = jest.fn()
    const { container } = render(
      <TermsMarkdownEditor
        value={'## 1. Introdução\n\nParágrafo inicial.'}
        onChange={onChange}
      />,
    )

    await waitFor(() => {
      expect(container.querySelector('.ProseMirror')).toBeInTheDocument()
    })

    expect(
      screen.queryByRole('button', { name: '+ Linha' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '+ Coluna' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Remover tabela' }),
    ).not.toBeInTheDocument()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Tabela' }))
    })

    await waitFor(() => {
      expect(onChange).toHaveBeenCalled()
    })

    const lastPayload = onChange.mock.calls[onChange.mock.calls.length - 1][0]
    expect(lastPayload).toBe(normalizeCanonicalMarkdown(lastPayload))
    expect(lastPayload).toContain('|')
    expect(lastPayload).toContain('---')

    expect(screen.getByRole('button', { name: '+ Linha' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '+ Coluna' })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Remover tabela' }),
    ).toBeInTheDocument()

    expect(screen.getByRole('button', { name: 'Tabela' })).toBeDisabled()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '+ Linha' }))
    })
    const rowsAfterAdd = container.querySelectorAll('.ProseMirror table tr')
    expect(rowsAfterAdd.length).toBe(4)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '+ Coluna' }))
    })
    const headersAfterAdd = container.querySelectorAll('.ProseMirror table th')
    expect(headersAfterAdd.length).toBe(4)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Remover tabela' }))
    })
    expect(container.querySelector('.ProseMirror table')).toBeNull()
  })

  it('serializes Enter, Shift+Enter, pipes, inline marks, and pasted HTML tables with td headers into clean GFM without [table] or [hardBreak]undefined', async () => {
    const onChange = jest.fn()
    const { container } = render(
      <TermsMarkdownEditor value={'Parágrafo base'} onChange={onChange} />,
    )

    await waitFor(() => {
      expect(container.querySelector('.ProseMirror')).toBeInTheDocument()
    })

    const editorRoot = container.querySelector('.ProseMirror') as HTMLElement

    // 1) Paste HTML table where row 0 uses <td> (Word-like) and a cell has multiple <p>, <br>, pipe, bold & link
    const htmlTable = [
      '<table>',
      '<tr><td>Coluna 1</td><td>Coluna 2</td></tr>',
      '<tr>',
      '<td><p>Linha A</p><p>Linha B<br>Linha C</p></td>',
      '<td><strong>Negrito</strong> | <a href="https://prefeitura.rio">Portal</a></td>',
      '</tr>',
      '</table>',
    ].join('')

    await act(async () => {
      fireEvent.paste(editorRoot, {
        clipboardData: {
          getData: (type: string) => (type === 'text/html' ? htmlTable : ''),
          types: ['text/html'],
        },
      })
    })

    await waitFor(() => {
      expect(container.querySelector('.ProseMirror table')).toBeInTheDocument()
    })

    const emittedAfterPaste =
      onChange.mock.calls[onChange.mock.calls.length - 1][0]
    expect(emittedAfterPaste).not.toContain('[table]')
    expect(emittedAfterPaste).not.toContain('[hardBreak]')
    expect(emittedAfterPaste).not.toContain('undefined')
    expect(emittedAfterPaste).toContain('| Coluna 1 | Coluna 2 |')
    expect(emittedAfterPaste).toContain('| --- | --- |')
    expect(emittedAfterPaste).toContain('Linha A Linha B Linha C')
    expect(emittedAfterPaste).toContain(
      '**Negrito** \\| [Portal](https://prefeitura.rio)',
    )

    // 2) Insert a fresh table and trigger Enter + Shift+Enter inside a cell
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Tabela' }))
    })

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Remover tabela' }),
      ).toBeInTheDocument()
    })

    // Button "Tabela" must be disabled while cursor is inside a table
    expect(screen.getByRole('button', { name: 'Tabela' })).toBeDisabled()

    editorRoot.focus()

    // Trigger Enter (splits cell into multiple <p>) and Shift+Enter (inserts hardBreak)
    await act(async () => {
      fireEvent.paste(editorRoot, {
        clipboardData: {
          getData: (type: string) => (type === 'text/plain' ? 'Parte 1' : ''),
          types: ['text/plain'],
        },
      })
      fireEvent.keyDown(editorRoot, { key: 'Enter', code: 'Enter' })
      fireEvent.paste(editorRoot, {
        clipboardData: {
          getData: (type: string) => (type === 'text/plain' ? 'Parte 2' : ''),
          types: ['text/plain'],
        },
      })
      fireEvent.keyDown(editorRoot, {
        key: 'Enter',
        code: 'Enter',
        shiftKey: true,
      })
      fireEvent.paste(editorRoot, {
        clipboardData: {
          getData: (type: string) => (type === 'text/plain' ? 'Parte 3' : ''),
          types: ['text/plain'],
        },
      })
    })

    await waitFor(() => {
      const latest = onChange.mock.calls[onChange.mock.calls.length - 1][0]
      expect(latest).toContain('Parte 1 Parte 2 Parte 3')
    })

    for (const [emitted] of onChange.mock.calls) {
      expect(emitted).not.toContain('[table]')
      expect(emitted).not.toContain('[hardBreak]')
      expect(emitted).not.toContain('undefined')
    }
  })

  it('preserves trailing bold/italic marks in table cells, headings, and list items without character corruption, and handles colspan via maxCols', async () => {
    const onChange = jest.fn()
    const { container } = render(
      <TermsMarkdownEditor
        value={[
          '## 1. **Objeto** e *Escopo*',
          '',
          '- Item 1 **negrito**',
          '',
          'Parágrafo final',
        ].join('\n')}
        onChange={onChange}
      />,
    )

    await waitFor(() => {
      expect(container.querySelector('.ProseMirror h2')).toBeInTheDocument()
    })

    const editorRoot = container.querySelector('.ProseMirror') as HTMLElement

    // Paste HTML table with trailing <strong>/<em> in headers and cells + pipe + multi-paragraph + colspan header
    const htmlWithTrailingMarks = [
      '<table>',
      '<tr><td><strong>Campo</strong></td><td><strong>Descrição</strong></td></tr>',
      '<tr><td>Texto <strong>Negrito</strong></td><td>| perigo</td></tr>',
      '<tr><td><p>1</p><p>2</p></td><td><em>Final</em></td></tr>',
      '</table>',
    ].join('')

    await act(async () => {
      fireEvent.paste(editorRoot, {
        clipboardData: {
          getData: (type: string) =>
            type === 'text/html' ? htmlWithTrailingMarks : '',
          types: ['text/html'],
        },
      })
    })

    await waitFor(() => {
      expect(onChange).toHaveBeenCalled()
    })

    const emitted = onChange.mock.calls[onChange.mock.calls.length - 1][0]
    expect(emitted).toContain('## 1. **Objeto** e *Escopo*')
    expect(emitted).toContain('- Item 1 **negrito**')
    expect(emitted).toContain('| **Campo** | **Descrição** |')
    expect(emitted).toContain('| Texto **Negrito** | \\| perigo |')
    expect(emitted).toContain('| 1 2 | *Final* |')

    // Paste HTML table whose first row has colspan="2" over 2 body columns -> must preserve maxCols
    const colspanHtmlTable = [
      '<table>',
      '<tr><td colspan="2">Título</td></tr>',
      '<tr><td>A</td><td>B</td></tr>',
      '</table>',
    ].join('')

    await act(async () => {
      fireEvent.paste(editorRoot, {
        clipboardData: {
          getData: (type: string) =>
            type === 'text/html' ? colspanHtmlTable : '',
          types: ['text/html'],
        },
      })
    })

    await waitFor(() => {
      const latest = onChange.mock.calls[onChange.mock.calls.length - 1][0]
      expect(latest).toContain('| A | B |')
    })

    const latestWithColspan =
      onChange.mock.calls[onChange.mock.calls.length - 1][0]
    expect(latestWithColspan).toContain(
      '\n\n| Título |  |\n| --- | --- |\n| A | B |',
    )
  })

  it('preserves blank-line block separators (\\n\\n) before tables after paragraphs, headings, and consecutive tables', async () => {
    const onChange = jest.fn()
    const { container } = render(
      <TermsMarkdownEditor
        value={[
          '## 1. Introdução',
          '',
          '| H1 | H2 |',
          '| --- | --- |',
          '| V1 | V2 |',
          '',
          'Parágrafo intermediário.',
          '',
          '| A | B |',
          '| --- | --- |',
          '| 1 | 2 |',
          '',
          '| C | D |',
          '| --- | --- |',
          '| 3 | 4 |',
        ].join('\n')}
        onChange={onChange}
      />,
    )

    await waitFor(() => {
      expect(container.querySelectorAll('.ProseMirror table')).toHaveLength(3)
    })

    // Trigger an edit in the first H2 so onUpdate emits full canonical markdown
    const editorRoot = container.querySelector('.ProseMirror') as HTMLElement
    const firstHeading = container.querySelector(
      '.ProseMirror h2',
    ) as HTMLElement
    editorRoot.focus()
    const textNode = firstHeading.firstChild as Text
    const range = document.createRange()
    range.setStart(textNode, textNode.textContent!.length)
    range.collapse(true)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)

    await act(async () => {
      document.dispatchEvent(new Event('selectionchange'))
      fireEvent.paste(editorRoot, {
        clipboardData: {
          getData: (type: string) =>
            type === 'text/plain' ? ' Atualizada' : '',
          types: ['text/plain'],
        },
      })
    })

    await waitFor(() => {
      expect(onChange).toHaveBeenCalled()
    })

    const emitted = onChange.mock.calls[onChange.mock.calls.length - 1][0]
    expect(emitted).toContain('## 1. Introdução Atualizada\n\n| H1 | H2 |')
    expect(emitted).toContain('Parágrafo intermediário.\n\n| A | B |')
    expect(emitted).toContain('| 1 | 2 |\n\n| C | D |')
  })

  it('rejects unsafe URLs like javascript:, data:, and /\\ when inserting links and accepts safe URLs', async () => {
    const onChange = jest.fn()
    const { container } = render(
      <TermsMarkdownEditor value={'Texto base'} onChange={onChange} />,
    )

    await waitFor(() => {
      expect(container.querySelector('.ProseMirror')).toBeInTheDocument()
    })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Link' }))
    })

    const urlInput = await screen.findByLabelText(/url do link/i)

    for (const unsafeUrl of [
      'javascript:alert(1)',
      'data:text/html,<script>1</script>',
      '/\\evil.example',
    ]) {
      fireEvent.change(urlInput, { target: { value: unsafeUrl } })
      fireEvent.click(screen.getByRole('button', { name: /aplicar link/i }))

      expect(screen.getByRole('alert')).toBeInTheDocument()
      expect(
        container.querySelector('.ProseMirror a[href^="javascript:"]'),
      ).toBeNull()
      expect(
        container.querySelector('.ProseMirror a[href^="data:"]'),
      ).toBeNull()
    }

    expect(onChange).not.toHaveBeenCalled()

    fireEvent.change(urlInput, {
      target: { value: 'https://prefeitura.rio/civitas' },
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /aplicar link/i }))
    })

    await waitFor(() => {
      expect(onChange).toHaveBeenCalled()
      expect(screen.queryByLabelText(/url do link/i)).not.toBeInTheDocument()
    })

    const emitted = onChange.mock.calls[onChange.mock.calls.length - 1][0]
    expect(emitted).toContain('https://prefeitura.rio/civitas')
    expect(
      container.querySelector(
        '.ProseMirror a[href="https://prefeitura.rio/civitas"]',
      ),
    ).toBeInTheDocument()

    // Select the inserted link in the editor and reopen Link popover to remove it
    const insertedLink = container.querySelector(
      '.ProseMirror a[href="https://prefeitura.rio/civitas"]',
    ) as HTMLElement
    const linkTextNode = insertedLink.firstChild as Text
    const editorRoot = container.querySelector('.ProseMirror') as HTMLElement
    editorRoot.focus()
    const linkRange = document.createRange()
    linkRange.setStart(linkTextNode, 1)
    linkRange.collapse(true)
    const sel = window.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(linkRange)
    await act(async () => {
      document.dispatchEvent(new Event('selectionchange'))
      await new Promise((resolve) => setTimeout(resolve, 30))
    })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Link' }))
    })

    const removeLinkBtn = await screen.findByRole('button', {
      name: /remover link/i,
    })
    await act(async () => {
      fireEvent.click(removeLinkBtn)
    })

    await waitFor(() => {
      expect(
        container.querySelector(
          '.ProseMirror a[href="https://prefeitura.rio/civitas"]',
        ),
      ).toBeNull()
    })
  })

  it('toggles H2 heading, updates live TOC counter, and supports undo/redo', async () => {
    const onChange = jest.fn()
    const { container } = render(
      <TermsMarkdownEditor value={'Parágrafo simples'} onChange={onChange} />,
    )

    await waitFor(() => {
      expect(container.querySelector('.ProseMirror')).toBeInTheDocument()
    })

    expect(screen.getByText('0 seções no Sumário')).toBeInTheDocument()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Seção (H2)' }))
    })

    await waitFor(() => {
      expect(screen.getByText('1 seção no Sumário')).toBeInTheDocument()
    })
    expect(container.querySelector('.ProseMirror h2')).toHaveTextContent(
      'Parágrafo simples',
    )

    const undoButton = screen.getByRole('button', { name: 'Desfazer' })
    expect(undoButton).not.toBeDisabled()

    await act(async () => {
      fireEvent.click(undoButton)
    })

    await waitFor(() => {
      expect(screen.getByText('0 seções no Sumário')).toBeInTheDocument()
    })

    const redoButton = screen.getByRole('button', { name: 'Refazer' })
    expect(redoButton).not.toBeDisabled()

    await act(async () => {
      fireEvent.click(redoButton)
    })

    await waitFor(() => {
      expect(screen.getByText('1 seção no Sumário')).toBeInTheDocument()
    })
  })

  it('syncs external value changes without triggering an infinite onUpdate loop', async () => {
    const onChange = jest.fn()
    const { container, rerender } = render(
      <TermsMarkdownEditor
        value={'## Versão 1\n\nConteúdo antigo.'}
        onChange={onChange}
      />,
    )

    await waitFor(() => {
      expect(container.querySelector('.ProseMirror h2')).toHaveTextContent(
        'Versão 1',
      )
    })

    expect(onChange).not.toHaveBeenCalled()

    rerender(
      <TermsMarkdownEditor
        value={'## Versão 2\n\n### Novo Subtítulo\n\nConteúdo clonado.'}
        onChange={onChange}
      />,
    )

    await waitFor(() => {
      expect(container.querySelector('.ProseMirror h2')).toHaveTextContent(
        'Versão 2',
      )
    })

    expect(container.querySelector('.ProseMirror h3')).toHaveTextContent(
      'Novo Subtítulo',
    )
    expect(container.querySelector('.ProseMirror')).toHaveTextContent(
      'Conteúdo clonado.',
    )
    expect(screen.getByText('1 seção no Sumário')).toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('applies link to selected text and strips unsafe links from pasted HTML or loaded Markdown', async () => {
    const onChange = jest.fn()
    const { container, rerender } = render(
      <TermsMarkdownEditor
        value={'Consulte o Portal da Transparência agora.'}
        onChange={onChange}
      />,
    )

    await waitFor(() => {
      expect(container.querySelector('.ProseMirror p')).toBeInTheDocument()
    })

    const editorRoot = container.querySelector('.ProseMirror') as HTMLElement
    const paragraph = container.querySelector('.ProseMirror p') as HTMLElement
    const textNode = paragraph.firstChild as Text
    expect(textNode?.textContent).toContain('Portal da Transparência')

    // Focus ProseMirror, select "Portal da Transparência" in DOM, and sync selection
    editorRoot.focus()
    const startOffset = textNode.textContent!.indexOf('Portal da Transparência')
    const endOffset = startOffset + 'Portal da Transparência'.length
    const range = document.createRange()
    range.setStart(textNode, startOffset)
    range.setEnd(textNode, endOffset)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)

    await act(async () => {
      document.dispatchEvent(new Event('selectionchange'))
      fireEvent.mouseUp(paragraph)
    })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Link' }))
    })

    const urlInput = await screen.findByLabelText(/url do link/i)
    fireEvent.change(urlInput, {
      target: { value: 'https://transparencia.prefeitura.rio' },
    })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /aplicar link/i }))
    })

    await waitFor(() => {
      expect(onChange).toHaveBeenCalled()
    })

    const emittedWithSelection =
      onChange.mock.calls[onChange.mock.calls.length - 1][0]
    expect(emittedWithSelection).toContain(
      '[Portal da Transparência](https://transparencia.prefeitura.rio)',
    )

    // Paste HTML with unsafe links -> must strip unsafe href marks
    await act(async () => {
      fireEvent.paste(editorRoot, {
        clipboardData: {
          getData: (type: string) =>
            type === 'text/html'
              ? '<p><a href="javascript:alert(1)">Ataque</a> e <a href="data:text/html,1">Dados</a></p>'
              : '',
          types: ['text/html'],
        },
      })
    })

    expect(
      container.querySelector('.ProseMirror a[href^="javascript:"]'),
    ).toBeNull()
    expect(container.querySelector('.ProseMirror a[href^="data:"]')).toBeNull()

    // Load Markdown with unsafe links -> must also strip unsafe href marks
    rerender(
      <TermsMarkdownEditor
        value={
          '[Perigoso](javascript:alert(1)) e [Dados](data:text/html,1) e [Seguro](/privacidade)'
        }
        onChange={onChange}
      />,
    )

    await waitFor(() => {
      expect(
        container.querySelector('.ProseMirror a[href="/privacidade"]'),
      ).toBeInTheDocument()
    })

    expect(
      container.querySelector('.ProseMirror a[href^="javascript:"]'),
    ).toBeNull()
    expect(container.querySelector('.ProseMirror a[href^="data:"]')).toBeNull()
  })

  it('closes an open Link popover and blocks mutations when disabled transitions to true', async () => {
    const onChange = jest.fn()
    const { container, rerender } = render(
      <TermsMarkdownEditor
        value={'## 1. Objeto\n\nTexto bloqueado.'}
        onChange={onChange}
      />,
    )

    await waitFor(() => {
      expect(container.querySelector('.ProseMirror')).toBeInTheDocument()
    })

    // Open Link popover while enabled
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Link' }))
    })
    expect(await screen.findByLabelText(/url do link/i)).toBeInTheDocument()

    // Transition to disabled={true} -> popover must close immediately and controls must disable
    rerender(
      <TermsMarkdownEditor
        value={'## 1. Objeto\n\nTexto bloqueado.'}
        onChange={onChange}
        disabled
      />,
    )

    await waitFor(() => {
      expect(screen.queryByLabelText(/url do link/i)).not.toBeInTheDocument()
      expect(container.querySelector('.ProseMirror')).toHaveAttribute(
        'contenteditable',
        'false',
      )
    })

    for (const name of TOOLBAR_CONTROL_NAMES) {
      expect(screen.getByRole('button', { name })).toBeDisabled()
    }
    expect(onChange).not.toHaveBeenCalled()
  })

  it('disables toolbar controls and editor editability when disabled is true', async () => {
    const { container } = render(
      <TermsMarkdownEditor
        value={'## 1. Objeto\n\nTexto bloqueado.'}
        onChange={jest.fn()}
        disabled
      />,
    )

    await waitFor(() => {
      expect(container.querySelector('.ProseMirror')).toHaveAttribute(
        'contenteditable',
        'false',
      )
    })

    for (const name of TOOLBAR_CONTROL_NAMES) {
      expect(screen.getByRole('button', { name })).toBeDisabled()
    }
  })
})
