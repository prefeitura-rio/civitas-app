'use client'

import { Check, ChevronDown, Copy, List } from 'lucide-react'
import type { ComponentProps } from 'react'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Separator } from '@/components/ui/separator'
import {
  extractTermsToc,
  normalizeCanonicalMarkdown,
  sanitizeTermsHref,
  shortSha256,
  type TermsTocItem,
} from '@/lib/terms-of-use/canonical-markdown'
import { cn } from '@/lib/utils'

export interface TermsDocumentViewProps {
  title: string
  subtitle?: string | null
  version: string
  effectiveLabel: string
  contentMarkdown: string
  contentSha256?: string | null
  acceptedAt?: string | null
  scrollContainerRef?: React.RefObject<HTMLElement>
  endRef?: React.Ref<HTMLDivElement>
  previewBadgeLabel?: string
}

interface HastNode {
  type?: string
  tagName?: string
  properties?: Record<string, unknown>
  children?: HastNode[]
}

function createAssignTocIdsPlugin(toc: TermsTocItem[]) {
  return function assignTocIdsPlugin() {
    return function transform(tree: HastNode) {
      let idx = 0
      const visit = (node: HastNode) => {
        if (node.type === 'element' && node.tagName === 'h2') {
          const tocItem = toc[idx++]
          if (tocItem) {
            node.properties = {
              ...node.properties,
              id: tocItem.id,
            }
          }
        }
        if (Array.isArray(node.children)) {
          for (const child of node.children) {
            visit(child)
          }
        }
      }
      visit(tree)
    }
  }
}

function formatAcceptedAt(
  acceptedAt: string | null | undefined,
): string | null {
  if (!acceptedAt) {
    return null
  }
  const parsed = new Date(acceptedAt)
  if (Number.isNaN(parsed.getTime())) {
    return acceptedAt
  }
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(parsed)
}

function termsUrlTransform(
  url: string,
  _key?: string,
  node?: { tagName?: string },
): string {
  if (node?.tagName === 'img') {
    return ''
  }
  return sanitizeTermsHref(url) ?? ''
}

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h1 className="mt-6 scroll-mt-6 text-xl font-bold tracking-tight text-foreground lg:text-xl print:text-black">
      {children}
    </h1>
  ),
  h2: ({ id, children }) => (
    <h2
      id={id}
      className="mt-8 scroll-mt-6 border-b border-border pb-2 text-lg font-semibold tracking-tight text-foreground first:mt-0 print:border-black/20 print:text-black"
    >
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-6 scroll-mt-6 text-base font-semibold tracking-tight text-foreground print:text-black">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="mt-4 scroll-mt-6 text-sm font-semibold tracking-tight text-foreground print:text-black">
      {children}
    </h4>
  ),
  p: ({ children }) => (
    <p className="mt-0 leading-relaxed text-foreground/90 print:text-black">
      {children}
    </p>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold text-foreground print:text-black">
      {children}
    </strong>
  ),
  ul: ({ children }) => (
    <ul className="list-disc space-y-1.5 pl-6 text-foreground/90 print:text-black">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal space-y-1.5 pl-6 text-foreground/90 print:text-black">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-primary/60 pl-4 italic text-muted-foreground print:border-black/40 print:text-black">
      {children}
    </blockquote>
  ),
  code: ({ children }) => (
    <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs text-primary print:bg-transparent print:text-black">
      {children}
    </code>
  ),
  pre: ({ children }) => (
    <pre className="overflow-x-auto rounded-md border border-border bg-background p-4 text-xs text-foreground print:border-black/20 print:bg-transparent print:text-black">
      {children}
    </pre>
  ),
  hr: () => <Separator className="my-6 print:bg-black/20" />,
  table: ({ children }) => (
    <div className="my-4 w-full overflow-x-auto rounded-md border border-border print:border-black/30">
      <table className="w-full border-collapse text-left text-sm">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="border-b border-border bg-secondary/60 print:border-black/30 print:bg-transparent">
      {children}
    </thead>
  ),
  tbody: ({ children }) => (
    <tbody className="divide-y divide-border print:divide-black/20">
      {children}
    </tbody>
  ),
  tr: ({ children }) => (
    <tr className="transition-colors hover:bg-accent/20 print:hover:bg-transparent">
      {children}
    </tr>
  ),
  th: ({ children }) => (
    <th className="px-3 py-2 font-semibold text-foreground print:text-black">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-3 py-2 align-top text-foreground/90 print:text-black">
      {children}
    </td>
  ),
  img: ({ alt }) => (alt ? <span>{alt}</span> : null),
  a: ({ href, children }) => {
    const safeHref = sanitizeTermsHref(href)
    if (!safeHref) {
      return <span>{children}</span>
    }

    const isExternal =
      safeHref.startsWith('http://') || safeHref.startsWith('https://')

    if (isExternal) {
      return (
        <a
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary underline underline-offset-4 hover:text-primary/80 print:text-black"
        >
          {children}
        </a>
      )
    }

    return (
      <a
        href={safeHref}
        className="font-medium text-primary underline underline-offset-4 hover:text-primary/80 print:text-black"
      >
        {children}
      </a>
    )
  },
}

const remarkPlugins = [remarkGfm]

export function TermsDocumentView({
  title,
  subtitle,
  version,
  effectiveLabel,
  contentMarkdown,
  contentSha256,
  acceptedAt,
  scrollContainerRef,
  endRef,
  previewBadgeLabel = 'Pré-visualização',
}: TermsDocumentViewProps) {
  const canonical = useMemo(
    () => normalizeCanonicalMarkdown(contentMarkdown),
    [contentMarkdown],
  )
  const toc = useMemo(() => extractTermsToc(canonical), [canonical])

  const rehypePlugins = useMemo<
    ComponentProps<typeof ReactMarkdown>['rehypePlugins']
  >(() => [createAssignTocIdsPlugin(toc)], [toc])

  const [activeId, setActiveId] = useState<string | null>(
    () => toc[0]?.id ?? null,
  )
  const [mobileTocOpen, setMobileTocOpen] = useState(false)
  const [copiedHash, setCopiedHash] = useState(false)
  const articleRef = useRef<HTMLElement>(null)
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const findHeadingElement = useCallback((id: string): HTMLElement | null => {
    const articleEl = articleRef.current
    if (!articleEl) {
      return null
    }
    for (const el of articleEl.querySelectorAll<HTMLElement>('h2[id]')) {
      if (el.id === id) {
        return el
      }
    }
    return null
  }, [])

  useEffect(() => {
    setActiveId((prev) => {
      if (prev && toc.some((item) => item.id === prev)) {
        return prev
      }
      return toc[0]?.id ?? null
    })
  }, [toc])

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current)
      }
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    const articleEl = articleRef.current
    if (
      typeof IntersectionObserver === 'undefined' ||
      toc.length === 0 ||
      !articleEl
    ) {
      return
    }

    const headingMap = new Map<string, HTMLElement>()
    for (const el of articleEl.querySelectorAll<HTMLElement>('h2[id]')) {
      headingMap.set(el.id, el)
    }

    const elements = toc
      .map((item) => headingMap.get(item.id) ?? null)
      .filter((el): el is HTMLElement => el !== null)

    if (elements.length === 0) {
      return
    }

    const rootEl = scrollContainerRef?.current ?? null
    const visibleIds = new Set<string>()

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const entryId = entry.target.id
          if (!entryId) {
            continue
          }
          if (entry.isIntersecting) {
            visibleIds.add(entryId)
          } else {
            visibleIds.delete(entryId)
          }
        }

        const firstVisible = toc.find((item) => visibleIds.has(item.id))
        if (firstVisible) {
          setActiveId(firstVisible.id)
          return
        }

        const rootTop = rootEl ? rootEl.getBoundingClientRect().top : 0
        let fallbackId: string | null = null
        for (const item of toc) {
          const el = headingMap.get(item.id)
          if (!el) {
            continue
          }
          if (el.getBoundingClientRect().top <= rootTop + 24) {
            fallbackId = item.id
          }
        }
        setActiveId(fallbackId ?? toc[0]?.id ?? null)
      },
      {
        root: rootEl,
        rootMargin: '-16px 0px -70% 0px',
        threshold: 0,
      },
    )

    for (const el of elements) {
      observer.observe(el)
    }

    return () => {
      observer.disconnect()
    }
  }, [toc, scrollContainerRef])

  const handleNavigateToSection = useCallback(
    (id: string, closeMobile = false) => {
      setActiveId(id)

      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current)
        scrollTimerRef.current = null
      }

      const scrollToTarget = () => {
        const target = findHeadingElement(id)
        if (target && typeof target.scrollIntoView === 'function') {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      }

      if (closeMobile) {
        setMobileTocOpen(false)
        scrollTimerRef.current = setTimeout(() => {
          scrollTimerRef.current = null
          scrollToTarget()
        }, 320)
        return
      }

      scrollToTarget()
    },
    [findHeadingElement],
  )

  const handleCopySha256 = useCallback(async () => {
    if (!contentSha256) {
      return
    }
    try {
      await navigator.clipboard?.writeText(contentSha256)
      setCopiedHash(true)
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = setTimeout(() => {
        setCopiedHash(false)
      }, 2000)
    } catch {
      setCopiedHash(false)
    }
  }, [contentSha256])

  const formattedAcceptedAt = useMemo(
    () => formatAcceptedAt(acceptedAt),
    [acceptedAt],
  )

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-6 px-4 py-6 lg:flex-row lg:items-start lg:gap-8 lg:px-6 lg:py-8 print:block print:max-w-none print:p-0">
      <Collapsible
        open={mobileTocOpen}
        onOpenChange={setMobileTocOpen}
        className="lg:hidden print:hidden"
      >
        <Card className="p-3">
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm font-medium text-foreground transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-center gap-2">
                <List className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Sumário do documento ({toc.length} seções)</span>
              </span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200',
                  mobileTocOpen && 'rotate-180',
                )}
                aria-hidden="true"
              />
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent className="CollapsibleContent">
            <nav aria-label="Sumário móvel" className="mt-2 border-t pt-2">
              {toc.length > 0 ? (
                <ul className="space-y-1">
                  {toc.map((item) => {
                    const isActive = activeId === item.id
                    return (
                      <li key={item.id}>
                        <a
                          href={`#${item.id}`}
                          onClick={(event) => {
                            event.preventDefault()
                            handleNavigateToSection(item.id, true)
                          }}
                          aria-current={isActive ? 'true' : undefined}
                          className={cn(
                            'flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            isActive
                              ? 'bg-accent font-medium text-foreground'
                              : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground',
                          )}
                        >
                          <span
                            className={cn(
                              'h-1.5 w-1.5 shrink-0 rounded-full',
                              isActive ? 'bg-primary' : 'bg-transparent',
                            )}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.title}</span>
                        </a>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="px-2 py-1.5 text-xs text-muted-foreground">
                  Nenhuma seção encontrada.
                </p>
              )}
            </nav>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      <aside
        aria-label="Sumário do documento"
        className="hidden lg:sticky lg:top-6 lg:block lg:w-[260px] lg:shrink-0 print:hidden"
      >
        <Card className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              SUMÁRIO
            </span>
            <Badge variant="secondary">{toc.length}</Badge>
          </div>
          <nav aria-label="Seções do documento" className="mt-3">
            {toc.length > 0 ? (
              <ul className="max-h-[calc(100dvh-15rem)] space-y-1 overflow-y-auto pr-1">
                {toc.map((item) => {
                  const isActive = activeId === item.id
                  return (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        onClick={(event) => {
                          event.preventDefault()
                          handleNavigateToSection(item.id)
                        }}
                        aria-current={isActive ? 'true' : undefined}
                        className={cn(
                          'flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          isActive
                            ? 'bg-accent font-medium text-foreground'
                            : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground',
                        )}
                      >
                        <span
                          className={cn(
                            'h-1.5 w-1.5 shrink-0 rounded-full',
                            isActive ? 'bg-primary' : 'bg-transparent',
                          )}
                          aria-hidden="true"
                        />
                        <span className="line-clamp-2">{item.title}</span>
                      </a>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">
                Nenhuma seção encontrada.
              </p>
            )}
          </nav>
        </Card>
      </aside>

      <Card className="min-w-0 flex-1 p-6 sm:p-8 print:border-0 print:bg-white print:p-0 print:text-black print:shadow-none">
        <article ref={articleRef}>
          <header>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary print:text-black">
                Documento Oficial • Município do Rio de Janeiro
              </p>

              {contentSha256 ? (
                <div className="inline-flex items-center gap-1 print:hidden">
                  <Badge variant="secondary" className="font-mono text-xs">
                    SHA-256: {shortSha256(contentSha256)}
                  </Badge>
                  <button
                    type="button"
                    onClick={handleCopySha256}
                    aria-label="Copiar hash SHA-256 completo"
                    title="Copiar hash SHA-256 completo"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {copiedHash ? (
                      <Check
                        className="h-3.5 w-3.5 text-primary"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              ) : (
                <Badge variant="outline" className="text-xs print:hidden">
                  {previewBadgeLabel}
                </Badge>
              )}
            </div>

            <h1 className="mt-3 scroll-m-0 text-2xl font-bold tracking-tight text-foreground lg:text-2xl print:text-black">
              {title}
            </h1>

            {subtitle ? (
              <p className="mt-2 text-sm text-muted-foreground print:text-black">
                {subtitle}
              </p>
            ) : null}

            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground print:hidden">
              <span>Versão {version}</span>
              <span aria-hidden="true">•</span>
              <span>{effectiveLabel}</span>
            </div>
          </header>

          <Separator className="my-5 print:bg-black/20" />

          <div className="max-w-[65ch] space-y-4 text-sm leading-relaxed text-foreground/90 print:max-w-none print:text-black">
            <ReactMarkdown
              remarkPlugins={remarkPlugins}
              rehypePlugins={rehypePlugins}
              urlTransform={termsUrlTransform}
              components={markdownComponents}
            >
              {canonical}
            </ReactMarkdown>
          </div>

          <footer
            data-testid="terms-print-footer"
            className="mt-8 hidden border-t border-black/20 pt-4 text-xs text-black print:block"
          >
            <p className="mt-0">
              <strong>Versão:</strong> {version}
            </p>
            <p className="mt-1">
              <strong>Vigência:</strong> {effectiveLabel}
            </p>
            {contentSha256 ? (
              <p className="mt-1 break-all font-mono">
                <strong>SHA-256:</strong> {contentSha256}
              </p>
            ) : null}
            {formattedAcceptedAt ? (
              <p className="mt-1">
                <strong>Data e hora do aceite:</strong> {formattedAcceptedAt}
              </p>
            ) : null}
          </footer>

          <div
            ref={endRef}
            data-testid="terms-document-end"
            className="h-px w-full"
            aria-hidden="true"
          />
        </article>
      </Card>
    </div>
  )
}
