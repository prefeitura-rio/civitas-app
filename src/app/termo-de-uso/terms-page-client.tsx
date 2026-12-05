'use client'

import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  LogOut,
  Printer,
  RefreshCw,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import logoDisqueDenuncia from '@/assets/logo_disque_denuncia.png'
import logoPrefeituraCivitas from '@/assets/pref-civitas-horizontal-03-bco-cor-SB.png'
import { Spinner } from '@/components/custom/spinner'
import { TermsDocumentView } from '@/components/terms/terms-document-view'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import type { CurrentTerms } from '@/lib/terms-of-use'
import {
  computeSha256Hex,
  normalizeCanonicalMarkdown,
} from '@/lib/terms-of-use/canonical-markdown'
import { logout } from '@/utils/logout'

import { acceptTermsAction } from './actions'
import { hasReachedDocumentEnd } from './document-end'

export interface TermsPageClientProps {
  terms: CurrentTerms
}

type IntegrityState =
  | { status: 'verifying'; hash: null }
  | { status: 'verified'; hash: string }
  | { status: 'mismatch'; hash: string }

interface ActionAlertState {
  variant: 'default' | 'destructive'
  title: string
  message: string
}

function formatAcceptedReceipt(acceptedAt: string | null): string {
  if (!acceptedAt) {
    return 'Termo aceito'
  }
  const parsed = new Date(acceptedAt)
  if (Number.isNaN(parsed.getTime())) {
    return `Aceito em ${acceptedAt}`
  }

  const datePart = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'America/Sao_Paulo',
  }).format(parsed)

  const timePart = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  }).format(parsed)

  return `Aceito em ${datePart} às ${timePart}`
}

export function TermsPageClient({ terms }: TermsPageClientProps) {
  const router = useRouter()
  const isReadOnly = terms.accepted

  const scrollerRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const versionKey = `${terms.id}:${terms.content_sha256}`
  const prevVersionKeyRef = useRef(versionKey)

  const [progress, setProgress] = useState(0)
  const [hasReachedEnd, setHasReachedEnd] = useState(false)
  const [checked, setChecked] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [actionAlert, setActionAlert] = useState<ActionAlertState | null>(null)
  const [integrity, setIntegrity] = useState<IntegrityState>({
    status: 'verifying',
    hash: null,
  })

  const scrollToTop = useCallback(() => {
    const scroller = scrollerRef.current
    if (!scroller) {
      return
    }
    if (typeof scroller.scrollTo === 'function') {
      scroller.scrollTo({ top: 0 })
    } else {
      scroller.scrollTop = 0
    }
  }, [])

  const measureScroll = useCallback(() => {
    const scroller = scrollerRef.current
    if (!scroller) {
      return
    }

    const { scrollTop, clientHeight, scrollHeight } = scroller
    if (clientHeight <= 0 || scrollHeight <= 0) {
      return
    }

    const reached = hasReachedDocumentEnd(scrollTop, clientHeight, scrollHeight)
    if (reached) {
      setProgress(100)
      setHasReachedEnd(true)
      return
    }

    const maxScroll = scrollHeight - clientHeight
    const ratio =
      maxScroll > 0 ? Math.min(1, Math.max(0, scrollTop / maxScroll)) : 0
    const nextProgress = Math.round(ratio * 100)
    setProgress((prev) => Math.max(prev, nextProgress))
  }, [])

  useEffect(() => {
    let cancelled = false
    setIntegrity({ status: 'verifying', hash: null })

    const verify = async () => {
      try {
        const computed = await computeSha256Hex(
          normalizeCanonicalMarkdown(terms.content_markdown),
        )
        if (cancelled) {
          return
        }
        const normalizedComputed = computed.toLowerCase()
        const expected = terms.content_sha256.trim().toLowerCase()

        if (normalizedComputed === expected) {
          setIntegrity({ status: 'verified', hash: normalizedComputed })
        } else {
          setIntegrity({ status: 'mismatch', hash: normalizedComputed })
        }
      } catch {
        if (!cancelled) {
          setIntegrity({ status: 'mismatch', hash: '' })
        }
      }
    }

    verify()

    return () => {
      cancelled = true
    }
  }, [terms.content_markdown, terms.content_sha256])

  useEffect(() => {
    if (prevVersionKeyRef.current !== versionKey) {
      prevVersionKeyRef.current = versionKey
      setChecked(false)
      setHasReachedEnd(false)
      setProgress(0)
      scrollToTop()
    }
  }, [versionKey, scrollToTop])

  useEffect(() => {
    if (isReadOnly) {
      return
    }

    const scroller = scrollerRef.current
    if (!scroller) {
      return
    }

    measureScroll()

    scroller.addEventListener('scroll', measureScroll, { passive: true })

    let resizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        measureScroll()
      })
      resizeObserver.observe(scroller)
      if (scroller.firstElementChild) {
        resizeObserver.observe(scroller.firstElementChild)
      }
    }

    let intersectionObserver: IntersectionObserver | null = null
    if (typeof IntersectionObserver !== 'undefined' && endRef.current) {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            setProgress(100)
            setHasReachedEnd(true)
          }
        },
        {
          root: scroller,
          threshold: 0,
        },
      )
      intersectionObserver.observe(endRef.current)
    }

    return () => {
      scroller.removeEventListener('scroll', measureScroll)
      resizeObserver?.disconnect()
      intersectionObserver?.disconnect()
    }
  }, [isReadOnly, versionKey, measureScroll])

  const canCheck =
    !isReadOnly &&
    integrity.status === 'verified' &&
    hasReachedEnd &&
    !isSubmitting

  const canAccept = canCheck && checked

  const handlePrint = () => {
    window.print()
  }

  const handleLogout = async () => {
    setIsLoggingOut(true)
    try {
      await logout()
    } finally {
      setIsLoggingOut(false)
    }
  }

  const handleAccept = async () => {
    if (!canAccept || integrity.status !== 'verified') {
      return
    }

    setIsSubmitting(true)
    setActionAlert(null)

    try {
      let result: Awaited<ReturnType<typeof acceptTermsAction>>
      try {
        result = await acceptTermsAction({
          termVersionId: terms.id,
          contentSha256: integrity.hash,
        })
      } catch {
        const errorMessage = 'Não foi possível registrar o aceite.'
        setActionAlert({
          variant: 'destructive',
          title: 'Erro ao registrar aceite',
          message: errorMessage,
        })
        toast.error(errorMessage)
        return
      }

      if (result.success || result.code === 'not_found') {
        router.replace('/')
        router.refresh()
        return
      }

      if (result.code === 'unauthorized') {
        toast.error(result.message ?? 'Sessão expirada. Entre novamente.')
        await logout()
        return
      }

      if (result.code === 'outdated' || result.code === 'hash_mismatch') {
        const message =
          result.message ??
          'Uma nova versão do Termo de Uso foi publicada. Releia o documento atualizado para continuar.'
        const isHashMismatch = result.code === 'hash_mismatch'

        setChecked(false)
        setHasReachedEnd(false)
        setProgress(0)
        scrollToTop()
        setActionAlert({
          variant: isHashMismatch ? 'destructive' : 'default',
          title: isHashMismatch
            ? 'Divergência de integridade no documento'
            : 'Nova versão do Termo de Uso publicada',
          message,
        })
        toast.warning(message)
        router.refresh()
        return
      }

      const errorMessage =
        result.message ?? 'Não foi possível registrar o aceite.'
      setActionAlert({
        variant: 'destructive',
        title: 'Erro ao registrar aceite',
        message: errorMessage,
      })
      toast.error(errorMessage)
    } finally {
      setIsSubmitting(false)
    }
  }

  const integrityMismatch = integrity.status === 'mismatch'

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground print:block print:h-auto print:overflow-visible print:bg-white print:text-black">
      <header className="shrink-0 border-b border-border bg-card print:hidden">
        <div className="mx-auto flex w-full max-w-[1120px] flex-wrap items-center justify-between gap-3 px-4 py-3 lg:px-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-4">
              <Image
                src={logoPrefeituraCivitas}
                alt="Logo Prefeitura do Rio de Janeiro e CIVITAS Rio"
                className="h-8 w-auto"
                priority
              />
              <Image
                src={logoDisqueDenuncia}
                alt="Logo Disque Denúncia"
                className="h-8 w-auto"
                priority
              />
            </div>

            <Badge variant="secondary" className="text-xs font-medium">
              v{terms.version} • {terms.effective_label}
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrint}
            >
              <Printer className="mr-2 h-4 w-4" aria-hidden="true" />
              Imprimir / PDF
            </Button>

            {isReadOnly ? (
              <Button asChild size="sm">
                <Link href="/">
                  <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
                  Voltar ao aplicativo
                </Link>
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                disabled={isLoggingOut || isSubmitting}
              >
                <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
                Sair
              </Button>
            )}
          </div>
        </div>

        {!isReadOnly ? (
          <div
            role="progressbar"
            aria-label="Progresso de leitura"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            className="h-[3px] w-full bg-secondary print:hidden"
          >
            <div
              className="h-full bg-primary transition-[width] duration-150 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        ) : null}
      </header>

      <main
        ref={scrollerRef}
        className="min-h-0 flex-1 overflow-y-auto print:h-auto print:overflow-visible"
      >
        {integrityMismatch ? (
          <div className="mx-auto w-full max-w-[1120px] px-4 pt-6 lg:px-6 print:hidden">
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>
                Falha na verificação de integridade (SHA-256)
              </AlertTitle>
              <AlertDescription className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Há uma divergência entre o conteúdo carregado e o hash SHA-256
                  esperado. O aceite foi bloqueado por segurança.
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => window.location.reload()}
                  className="shrink-0"
                >
                  <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
                  Recarregar página
                </Button>
              </AlertDescription>
            </Alert>
          </div>
        ) : null}

        {!isReadOnly && actionAlert ? (
          <div className="mx-auto w-full max-w-[1120px] px-4 pt-6 lg:px-6 print:hidden">
            <Alert variant={actionAlert.variant}>
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>{actionAlert.title}</AlertTitle>
              <AlertDescription>{actionAlert.message}</AlertDescription>
            </Alert>
          </div>
        ) : null}

        <TermsDocumentView
          title={terms.title}
          subtitle={terms.subtitle}
          version={terms.version}
          effectiveLabel={terms.effective_label}
          contentMarkdown={terms.content_markdown}
          contentSha256={terms.content_sha256}
          acceptedAt={terms.accepted_at}
          scrollContainerRef={scrollerRef}
          endRef={endRef}
        />
      </main>

      <footer className="shrink-0 border-t border-border bg-card print:hidden">
        <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between lg:px-6">
          {isReadOnly ? (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <Badge
                  variant="outline"
                  className="gap-1.5 border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-400"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{formatAcceptedReceipt(terms.accepted_at)}</span>
                </Badge>
              </div>

              <div className="flex items-center gap-4">
                <Link
                  href="/privacidade"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>Aviso de Privacidade</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-1">
                <div className="flex items-start gap-2.5 sm:items-center">
                  <Checkbox
                    id="terms-accept-checkbox"
                    checked={checked}
                    onCheckedChange={(value) => {
                      const nextChecked = value === true
                      setChecked(nextChecked)
                      if (nextChecked) {
                        setActionAlert(null)
                      }
                    }}
                    disabled={!canCheck}
                  />
                  <Label
                    htmlFor="terms-accept-checkbox"
                    className="cursor-pointer text-sm leading-snug text-foreground peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    Li integralmente e concordo com os termos de uso da
                    plataforma CIVITAS.
                  </Label>
                </div>
                {integrity.status !== 'mismatch' ? (
                  hasReachedEnd ? (
                    <p className="mt-0 pl-6 text-xs text-emerald-400">
                      ✓ Leitura concluída
                    </p>
                  ) : (
                    <p className="mt-0 pl-6 text-xs text-muted-foreground">
                      Role até o final do documento para habilitar o aceite (
                      {progress}%).
                    </p>
                  )
                ) : null}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3">
                <Link
                  href="/privacidade"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>Aviso de Privacidade</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </Link>

                <Button
                  type="button"
                  onClick={handleAccept}
                  disabled={!canAccept}
                >
                  {isSubmitting ? (
                    <>
                      <Spinner className="text-current" />
                      <span className="ml-2">Registrando aceite...</span>
                    </>
                  ) : (
                    'Aceitar e continuar'
                  )}
                </Button>
              </div>
            </>
          )}
        </div>
      </footer>
    </div>
  )
}
