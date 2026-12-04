'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

import { Spinner } from '@/components/custom/spinner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { api } from '@/lib/api'
import type { CurrentTerms } from '@/lib/terms-of-use'

import { acceptTermsAction } from './actions'
import { hasReachedDocumentEnd } from './document-end'

export function TermsAcceptance({ terms }: { terms: CurrentTerms }) {
  const router = useRouter()
  const scrollerRef = useRef<HTMLDivElement>(null)
  const pagesRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const readyRef = useRef(false)
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [hasReachedEnd, setHasReachedEnd] = useState(false)
  const [checked, setChecked] = useState(false)
  const [pending, setPending] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    const scroller = scrollerRef.current
    const pages = pagesRef.current
    const end = endRef.current
    if (!scroller || !pages || !end) {
      return
    }

    let cancelled = false
    let destroyLoading: (() => Promise<void>) | null = null

    const markEndIfVisible = () => {
      if (!readyRef.current) {
        return
      }
      if (
        hasReachedDocumentEnd(
          scroller.scrollTop,
          scroller.clientHeight,
          scroller.scrollHeight,
        )
      ) {
        setHasReachedEnd(true)
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!readyRef.current) {
          return
        }
        if (entries.some((entry) => entry.isIntersecting)) {
          setHasReachedEnd(true)
        }
      },
      { root: scroller, threshold: 1 },
    )
    observer.observe(end)
    scroller.addEventListener('scroll', markEndIfVisible)

    async function renderPdf(
      scrollerEl: HTMLDivElement,
      pagesEl: HTMLDivElement,
    ) {
      try {
        const pdfjs = await import('pdfjs-dist')
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

        const response = await api.get<ArrayBuffer>(
          '/terms-of-use/current/file',
          { responseType: 'arraybuffer' },
        )
        if (cancelled) {
          return
        }

        const loadingTask = pdfjs.getDocument({ data: response.data })
        destroyLoading = () => loadingTask.destroy()
        const pdf = await loadingTask.promise
        pagesEl.replaceChildren()

        const availableWidth = Math.max(scrollerEl.clientWidth - 32, 280)
        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
          if (cancelled) {
            return
          }
          const page = await pdf.getPage(pageNumber)
          const unscaled = page.getViewport({ scale: 1 })
          const scale = Math.min(1.35, availableWidth / unscaled.width)
          const viewport = page.getViewport({ scale })
          const canvas = document.createElement('canvas')
          const context = canvas.getContext('2d')
          if (!context) {
            throw new Error('canvas')
          }
          const ratio = window.devicePixelRatio || 1
          canvas.width = Math.floor(viewport.width * ratio)
          canvas.height = Math.floor(viewport.height * ratio)
          canvas.style.width = `${viewport.width}px`
          canvas.style.height = `${viewport.height}px`
          canvas.className = 'mx-auto mb-4 max-w-full bg-white shadow-sm'
          context.setTransform(ratio, 0, 0, ratio, 0, 0)
          pagesEl.appendChild(canvas)
          await page.render({ canvasContext: context, viewport }).promise
        }

        if (cancelled) {
          return
        }
        readyRef.current = true
        setReady(true)
        markEndIfVisible()
      } catch {
        if (!cancelled) {
          setLoadError(true)
        }
      }
    }

    renderPdf(scroller, pages).catch(() => {
      if (!cancelled) {
        setLoadError(true)
      }
    })

    return () => {
      cancelled = true
      readyRef.current = false
      observer.disconnect()
      scroller.removeEventListener('scroll', markEndIfVisible)
      destroyLoading?.().catch(() => undefined)
    }
  }, [])

  async function accept() {
    setPending(true)
    setSubmitError(null)
    const result = await acceptTermsAction()
    if (!result.success) {
      setSubmitError(result.message)
      setPending(false)
      return
    }
    router.replace('/')
    router.refresh()
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b px-4 py-3">
        <h1 className="text-lg font-semibold">{terms.title}</h1>
        <p className="text-sm text-muted-foreground">
          Versão {terms.version} · {terms.effective_label}
        </p>
      </div>

      <div
        ref={scrollerRef}
        className="min-h-0 flex-1 overflow-y-auto bg-muted/40 px-4 py-6"
      >
        {!ready && !loadError && (
          <div className="flex justify-center py-16">
            <Spinner className="size-6" />
          </div>
        )}
        <div ref={pagesRef} className="mx-auto max-w-3xl" />
        <div ref={endRef} className="h-px" aria-hidden />
        {loadError && (
          <p className="mx-auto max-w-3xl text-sm text-destructive">
            Não foi possível abrir o termo. Atualize a página e tente de novo.
          </p>
        )}
      </div>

      <footer className="shrink-0 space-y-3 border-t bg-background px-4 py-4">
        <p className="text-sm text-muted-foreground">
          {hasReachedEnd
            ? 'Você chegou ao final do documento.'
            : 'Role até o final do documento para habilitar o aceite.'}
        </p>
        <div className="flex items-start gap-2">
          <Checkbox
            id="terms-read"
            checked={checked}
            disabled={!hasReachedEnd || pending}
            onCheckedChange={(value) => setChecked(value === true)}
          />
          <Label htmlFor="terms-read" className="text-sm font-normal leading-5">
            Li e compreendi este Termo de Uso e Responsabilidade.
          </Label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            disabled={!hasReachedEnd || !checked || pending || loadError}
            onClick={() => {
              accept().catch(() => {
                setSubmitError('Não foi possível registrar o aceite.')
                setPending(false)
              })
            }}
          >
            {pending ? 'Registrando…' : 'Aceitar e continuar'}
          </Button>
          <Link
            href="/privacidade"
            target="_blank"
            rel="noreferrer"
            className="text-sm underline hover:text-primary"
          >
            Aviso de Privacidade
          </Link>
        </div>
        {submitError && (
          <p className="text-sm text-destructive">{submitError}</p>
        )}
      </footer>
    </div>
  )
}
