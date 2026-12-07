'use client'

import Link from '@tiptap/extension-link'
import { Table } from '@tiptap/extension-table'
import { TableCell } from '@tiptap/extension-table-cell'
import { TableHeader } from '@tiptap/extension-table-header'
import { TableRow } from '@tiptap/extension-table-row'
import {
  type Editor,
  EditorContent,
  useEditor,
  useEditorState,
} from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Plus,
  Redo2,
  Table as TableIcon,
  Trash2,
  Undo2,
  Unlink,
} from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'
import {
  Markdown,
  type MarkdownNodeSpec,
  type MarkdownStorage,
} from 'tiptap-markdown'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import {
  extractTermsToc,
  normalizeCanonicalMarkdown,
  sanitizeTermsHref,
} from '@/lib/terms-of-use/canonical-markdown'
import { cn } from '@/lib/utils'

export interface TermsMarkdownEditorProps {
  value: string
  onChange: (canonicalMarkdown: string) => void
  disabled?: boolean
}

type SerializerState = Parameters<MarkdownNodeSpec['serialize']>[0]
type ProseMirrorNode = Parameters<MarkdownNodeSpec['serialize']>[1]

type HardBreakSerializer = (
  state: SerializerState,
  node: ProseMirrorNode,
  parent: ProseMirrorNode,
  index: number,
) => void

interface MutableTableSerializerState {
  out: string
  closed: ProseMirrorNode | null
  delim: string
  startOfLine: boolean
  inTable?: boolean
  nodes: Record<string, HardBreakSerializer | undefined>
  write: (text?: string) => void
  renderInline: (parent: ProseMirrorNode) => void
  ensureNewLine: () => void
  closeBlock: (node: ProseMirrorNode) => void
}

function escapeUnescapedPipes(text: string): string {
  let result = ''
  let escaped = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (escaped) {
      result += ch
      escaped = false
      continue
    }
    if (ch === '\\') {
      result += ch
      escaped = true
      continue
    }
    if (ch === '|') {
      result += '\\|'
      continue
    }
    result += ch
  }
  return result
}

let isTiptapMarkdownStatePatched = false

function patchTiptapMarkdownSerializerState(state: object): void {
  if (isTiptapMarkdownStatePatched) {
    return
  }
  const tiptapProto = Object.getPrototypeOf(state) as {
    render?: unknown
    markString?: unknown
  } | null
  const pmProto = tiptapProto
    ? (Object.getPrototypeOf(tiptapProto) as {
        render?: unknown
        markString?: unknown
      } | null)
    : null

  if (
    tiptapProto &&
    pmProto &&
    typeof pmProto.render === 'function' &&
    typeof pmProto.markString === 'function'
  ) {
    // prosemirror-markdown@1.14.1 already handles expelEnclosingWhitespace via
    // inlineContext; tiptap-markdown@0.9.0's legacy trimInline corrupts marks
    // that end a block (table cells, headings, list items).
    tiptapProto.render = pmProto.render
    tiptapProto.markString = pmProto.markString
    isTiptapMarkdownStatePatched = true
  }
}

const SafeMarkdown = Markdown.extend({
  onBeforeCreate(event) {
    this.parent?.(event)

    const markdownStorage = (
      this.editor.storage as unknown as {
        markdown?: {
          serializer?: {
            serialize: (content: ProseMirrorNode) => string
          }
        }
      }
    ).markdown

    const serializer = markdownStorage?.serializer
    if (serializer && !isTiptapMarkdownStatePatched) {
      const emptyDoc = this.editor.schema.topNodeType.createAndFill()
      if (emptyDoc) {
        Object.defineProperty(serializer, 'nodes', {
          configurable: true,
          value: {
            paragraph: (state: object) => {
              patchTiptapMarkdownSerializerState(state)
            },
          },
        })
        try {
          serializer.serialize(emptyDoc)
        } finally {
          delete (serializer as unknown as Record<string, unknown>).nodes
        }
      }
    }
  },
})

const ResilientTable = Table.extend({
  addStorage() {
    return {
      markdown: {
        serialize(rawState: SerializerState, node: ProseMirrorNode) {
          if (node.childCount === 0) {
            return
          }

          const state = rawState as unknown as MutableTableSerializerState
          const originalHardBreak = state.nodes.hardBreak

          state.inTable = true
          state.nodes.hardBreak = (
            _s: SerializerState,
            hbNode: ProseMirrorNode,
            parent: ProseMirrorNode,
            index: number,
          ) => {
            for (let i = index + 1; i < parent.childCount; i++) {
              if (parent.child(i).type !== hbNode.type) {
                state.write(' ')
                return
              }
            }
          }

          try {
            const prevOut = state.out
            const prevClosed = state.closed
            const prevDelim = state.delim
            const prevStartOfLine = state.startOfLine

            const serializedRows: string[][] = []
            let maxCols = 0

            try {
              node.forEach((row) => {
                const rowCells: string[] = []
                row.forEach((cell) => {
                  const cellParts: string[] = []
                  cell.forEach((child) => {
                    state.out = ''
                    state.closed = null
                    state.delim = ''
                    state.startOfLine = true

                    if (child.isTextblock) {
                      state.renderInline(child)
                    } else if (child.textContent.trim()) {
                      state.write(child.textContent)
                    }
                    const rendered = state.out

                    const normalizedPart = rendered
                      .replace(/\\\r?\n/g, ' ')
                      .replace(/\r?\n/g, ' ')
                      .replace(/\s+/g, ' ')
                      .trim()

                    if (normalizedPart) {
                      cellParts.push(normalizedPart)
                    }
                  })

                  rowCells.push(escapeUnescapedPipes(cellParts.join(' ')))

                  const colspanRaw = Number(cell.attrs?.colspan ?? 1)
                  const colspan =
                    Number.isFinite(colspanRaw) && colspanRaw > 1
                      ? Math.floor(colspanRaw)
                      : 1
                  for (let span = 1; span < colspan; span++) {
                    rowCells.push('')
                  }
                })

                maxCols = Math.max(maxCols, rowCells.length)
                serializedRows.push(rowCells)
              })
            } finally {
              state.out = prevOut
              state.closed = prevClosed
              state.delim = prevDelim
              state.startOfLine = prevStartOfLine
            }

            if (maxCols === 0) {
              return
            }

            serializedRows.forEach((rowCells, rowIndex) => {
              state.write('| ')
              for (let colIndex = 0; colIndex < maxCols; colIndex++) {
                if (colIndex > 0) {
                  state.write(' | ')
                }
                state.write(rowCells[colIndex] ?? '')
              }
              state.write(' |')
              state.ensureNewLine()

              if (rowIndex === 0) {
                const delimiterRow = Array.from({ length: maxCols })
                  .map(() => '---')
                  .join(' | ')
                state.write(`| ${delimiterRow} |`)
                state.ensureNewLine()
              }
            })

            state.closeBlock(node)
          } finally {
            state.nodes.hardBreak = originalHardBreak
            state.inTable = false
          }
        },
        parse: {},
      },
    }
  },
})

const RestrictedTableCell = TableCell.extend({
  content: 'paragraph+',
})

const RestrictedTableHeader = TableHeader.extend({
  content: 'paragraph+',
})

const EDITOR_EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    codeBlock: false,
    code: false,
    blockquote: false,
    strike: false,
    link: false,
    underline: false,
  }),
  Link.configure({
    openOnClick: false,
    autolink: true,
    protocols: ['http', 'https', 'mailto'],
    isAllowedUri: (url) => sanitizeTermsHref(url) !== null,
    shouldAutoLink: (url) => sanitizeTermsHref(url) !== null,
    HTMLAttributes: {
      class:
        'font-medium text-primary underline underline-offset-4 hover:text-primary/80',
    },
  }),
  ResilientTable.configure({ resizable: false }),
  TableRow,
  RestrictedTableHeader,
  RestrictedTableCell,
  SafeMarkdown.configure({
    html: false,
    tightLists: true,
    transformPastedText: true,
    transformCopiedText: false,
  }),
]

const EDITOR_PROPS = {
  attributes: {
    'aria-label': 'Conteúdo do Termo de Uso',
    class: cn(
      'min-h-[380px] text-sm leading-relaxed text-foreground/90 outline-none',
      '[&_h2]:mt-8 [&_h2]:border-b [&_h2]:border-border [&_h2]:pb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-foreground [&_h2:first-child]:mt-0',
      '[&_h3]:mt-6 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:tracking-tight [&_h3]:text-foreground',
      '[&_p]:mt-0 [&_p]:mb-4 [&_p]:leading-relaxed [&_p]:text-foreground/90 [&_p:last-child]:mb-0',
      '[&_strong]:font-semibold [&_strong]:text-foreground',
      '[&_ul]:my-3 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-6 [&_ul]:text-foreground/90',
      '[&_ol]:my-3 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-6 [&_ol]:text-foreground/90',
      '[&_li]:leading-relaxed [&_li>p]:mb-0',
      '[&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_table]:border [&_table]:border-border [&_table]:text-left [&_table]:text-sm',
      '[&_th]:border [&_th]:border-border [&_th]:bg-secondary/60 [&_th]:px-3 [&_th]:py-2 [&_th]:font-semibold [&_th]:text-foreground',
      '[&_td]:border [&_td]:border-border [&_td]:px-3 [&_td]:py-2 [&_td]:align-top [&_td]:text-foreground/90',
      '[&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4',
    ),
  },
}

const docTocCountCache = new WeakMap<object, number>()

function countDocH2Sections(doc: ProseMirrorNode): number {
  const cached = docTocCountCache.get(doc)
  if (cached !== undefined) {
    return cached
  }

  let count = 0
  doc.forEach((node) => {
    if (node.type.name === 'heading' && node.attrs.level === 2) {
      if (node.textContent.replace(/\*\*|\*|`/g, '').trim().length > 0) {
        count += 1
      }
    }
  })

  docTocCountCache.set(doc, count)
  return count
}

function getEditorMarkdown(editor: Editor): string {
  const storage = editor.storage as unknown as {
    markdown?: MarkdownStorage
  }
  return storage.markdown?.getMarkdown() ?? ''
}

interface ToolbarButtonProps {
  label: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}

function ToolbarButton({
  label,
  active,
  disabled = false,
  onClick,
  children,
}: ToolbarButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'h-8 w-8 p-0',
        active
          ? 'bg-accent text-primary hover:bg-accent hover:text-primary'
          : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
      )}
    >
      {children}
    </Button>
  )
}

export function TermsMarkdownEditor({
  value,
  onChange,
  disabled = false,
}: TermsMarkdownEditorProps): React.JSX.Element {
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  const prevValueRef = useRef(value)
  const lastEmittedMarkdownRef = useRef<string | null>(null)
  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const [linkError, setLinkError] = useState<string | null>(null)

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    content: normalizeCanonicalMarkdown(value),
    extensions: EDITOR_EXTENSIONS,
    editorProps: EDITOR_PROPS,
    onUpdate: ({ editor: activeEditor }) => {
      const canonical = normalizeCanonicalMarkdown(
        getEditorMarkdown(activeEditor),
      )
      lastEmittedMarkdownRef.current = canonical
      onChangeRef.current(canonical)
    },
  })

  useEffect(() => {
    if (disabled) {
      setLinkPopoverOpen(false)
    }
    if (!editor) {
      return
    }
    editor.setEditable(!disabled, false)
  }, [editor, disabled])

  useEffect(() => {
    if (!editor) {
      return
    }
    if (prevValueRef.current === value) {
      return
    }
    prevValueRef.current = value
    const normalizedValue = normalizeCanonicalMarkdown(value)
    if (lastEmittedMarkdownRef.current === normalizedValue) {
      return
    }
    const currentMarkdown = normalizeCanonicalMarkdown(
      getEditorMarkdown(editor),
    )
    if (normalizedValue !== currentMarkdown) {
      lastEmittedMarkdownRef.current = normalizedValue
      editor.commands.setContent(normalizedValue, { emitUpdate: false })
    }
  }, [editor, value])

  const editorState = useEditorState({
    editor,
    selector: (ctx) => {
      if (!ctx.editor) {
        return null
      }
      return {
        isH2: ctx.editor.isActive('heading', { level: 2 }),
        isH3: ctx.editor.isActive('heading', { level: 3 }),
        isBold: ctx.editor.isActive('bold'),
        isItalic: ctx.editor.isActive('italic'),
        isBulletList: ctx.editor.isActive('bulletList'),
        isOrderedList: ctx.editor.isActive('orderedList'),
        isTable: ctx.editor.isActive('table'),
        isLink: ctx.editor.isActive('link'),
        canUndo: ctx.editor.can().undo(),
        canRedo: ctx.editor.can().redo(),
        tocCount: countDocH2Sections(ctx.editor.state.doc),
      }
    },
  })

  const tocCount =
    editorState?.tocCount ??
    extractTermsToc(normalizeCanonicalMarkdown(value)).length
  const tocCountLabel =
    tocCount === 1 ? '1 seção no Sumário' : `${tocCount} seções no Sumário`

  const handleLinkPopoverOpenChange = (nextOpen: boolean) => {
    if (disabled || !editor) {
      setLinkPopoverOpen(false)
      return
    }
    setLinkPopoverOpen(nextOpen)
    if (nextOpen) {
      const existingHref = editor.getAttributes('link').href
      setLinkUrl(typeof existingHref === 'string' ? existingHref : '')
      setLinkError(null)
    }
  }

  const handleApplyLink = (event: React.FormEvent) => {
    event.preventDefault()
    event.stopPropagation()

    if (!editor || disabled) {
      return
    }

    const safeHref = sanitizeTermsHref(linkUrl)
    if (!safeHref) {
      setLinkError(
        'URL inválida. Use apenas links http://, https://, mailto: ou caminhos internos iniciados por /.',
      )
      return
    }

    setLinkError(null)

    if (editor.isActive('link')) {
      editor
        .chain()
        .focus()
        .extendMarkRange('link')
        .setLink({ href: safeHref })
        .run()
    } else if (!editor.state.selection.empty) {
      editor.chain().focus().setLink({ href: safeHref }).run()
    } else {
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'text',
          text: safeHref,
          marks: [{ type: 'link', attrs: { href: safeHref } }],
        })
        .run()
    }

    setLinkPopoverOpen(false)
  }

  const handleRemoveLink = () => {
    if (!editor || disabled) {
      return
    }
    editor.chain().focus().extendMarkRange('link').unsetLink().run()
    setLinkPopoverOpen(false)
    setLinkError(null)
  }

  return (
    <div className="w-full">
      <div
        role="toolbar"
        aria-label="Ferramentas de formatação"
        className="flex flex-wrap items-center gap-1 rounded-t-md border border-input bg-background px-2.5 py-2"
      >
        <ToolbarButton
          label="Seção (H2)"
          active={Boolean(editorState?.isH2)}
          disabled={disabled || !editor}
          onClick={() =>
            editor?.chain().focus().toggleHeading({ level: 2 }).run()
          }
        >
          <Heading2 className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>

        <ToolbarButton
          label="Subtítulo (H3)"
          active={Boolean(editorState?.isH3)}
          disabled={disabled || !editor}
          onClick={() =>
            editor?.chain().focus().toggleHeading({ level: 3 }).run()
          }
        >
          <Heading3 className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-5" />

        <ToolbarButton
          label="Negrito"
          active={Boolean(editorState?.isBold)}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          <Bold className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>

        <ToolbarButton
          label="Itálico"
          active={Boolean(editorState?.isItalic)}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          <Italic className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-5" />

        <ToolbarButton
          label="Lista"
          active={Boolean(editorState?.isBulletList)}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          <List className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>

        <ToolbarButton
          label="Lista numerada"
          active={Boolean(editorState?.isOrderedList)}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-5" />

        <ToolbarButton
          label="Tabela"
          disabled={disabled || !editor || Boolean(editorState?.isTable)}
          onClick={() => {
            if (!editor || editor.isActive('table')) {
              return
            }
            editor
              .chain()
              .focus()
              .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
              .run()
          }}
        >
          <TableIcon className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>

        {editorState?.isTable ? (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="+ Linha"
              disabled={disabled}
              onClick={() => editor?.chain().focus().addRowAfter().run()}
              className="h-8 gap-1 px-2 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>Linha</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="+ Coluna"
              disabled={disabled}
              onClick={() => editor?.chain().focus().addColumnAfter().run()}
              className="h-8 gap-1 px-2 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>Coluna</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={() => editor?.chain().focus().deleteTable().run()}
              className="h-8 gap-1 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Remover tabela</span>
            </Button>
          </div>
        ) : null}

        <Popover
          open={linkPopoverOpen}
          onOpenChange={handleLinkPopoverOpenChange}
        >
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Link"
              title="Link"
              aria-pressed={Boolean(editorState?.isLink)}
              disabled={disabled || !editor}
              className={cn(
                'h-8 w-8 p-0',
                editorState?.isLink
                  ? 'bg-accent text-primary hover:bg-accent hover:text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              )}
            >
              <LinkIcon className="h-4 w-4" aria-hidden="true" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 space-y-3">
            <form onSubmit={handleApplyLink} className="space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="terms-editor-link-url"
                  className="text-xs font-medium text-foreground"
                >
                  URL do link
                </label>
                <Input
                  id="terms-editor-link-url"
                  aria-label="URL do link"
                  type="text"
                  disabled={disabled}
                  value={linkUrl}
                  onChange={(event) => {
                    setLinkUrl(event.target.value)
                    if (linkError) {
                      setLinkError(null)
                    }
                  }}
                  placeholder="https://prefeitura.rio ou /privacidade"
                  autoFocus
                />
                {linkError ? (
                  <p role="alert" className="text-xs text-destructive">
                    {linkError}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Permitidos: http://, https://, mailto: ou /caminho.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                {editorState?.isLink ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={disabled}
                    onClick={handleRemoveLink}
                    className="gap-1 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remover link</span>
                  </Button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setLinkPopoverOpen(false)}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" size="sm" disabled={disabled}>
                    Aplicar link
                  </Button>
                </div>
              </div>
            </form>
          </PopoverContent>
        </Popover>

        <Separator orientation="vertical" className="mx-1 h-5" />

        <ToolbarButton
          label="Desfazer"
          disabled={disabled || !editorState?.canUndo}
          onClick={() => editor?.chain().focus().undo().run()}
        >
          <Undo2 className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>

        <ToolbarButton
          label="Refazer"
          disabled={disabled || !editorState?.canRedo}
          onClick={() => editor?.chain().focus().redo().run()}
        >
          <Redo2 className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>

        <span
          aria-live="polite"
          className="ml-auto px-1.5 text-xs font-medium text-muted-foreground"
        >
          {tocCountLabel}
        </span>
      </div>

      <div
        onClick={(event) => {
          if (disabled || !editor) {
            return
          }
          if (event.target === event.currentTarget) {
            editor.commands.focus()
          }
        }}
        className={cn(
          'min-h-[420px] rounded-b-md border border-t-0 border-input bg-card p-5',
          disabled && 'cursor-not-allowed opacity-60',
        )}
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}
