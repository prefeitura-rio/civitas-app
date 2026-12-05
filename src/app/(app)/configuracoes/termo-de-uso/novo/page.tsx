'use client'

import { AlertCircle, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import React, { Suspense } from 'react'

import { Spinner } from '@/components/custom/spinner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useTermsVersion } from '@/hooks/useQueries/useTermsVersions'

import { TermsDraftEditorPage } from '../components/terms-draft-editor-page'

function NewTermsVersionContent() {
  const searchParams = useSearchParams()
  const fromId = searchParams.get('from')?.trim() || undefined

  const {
    data: sourceVersion,
    isLoading,
    isError,
    refetch,
  } = useTermsVersion(fromId, Boolean(fromId))

  if (fromId && isLoading) {
    return (
      <div
        className="page-content flex items-center justify-center"
        role="status"
        aria-label="Carregando versão base"
      >
        <Spinner className="size-6" />
      </div>
    )
  }

  if (fromId && isError) {
    return (
      <div className="page-content space-y-4 overflow-y-auto">
        <Button asChild variant="outline" size="sm" className="gap-1.5">
          <Link href="/configuracoes/termo-de-uso">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Voltar</span>
          </Link>
        </Button>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>
            Não foi possível carregar a versão selecionada para duplicação.
          </AlertTitle>
          <AlertDescription className="mt-2 flex flex-wrap items-center gap-3">
            <span>
              Verifique se a versão ainda existe ou tente carregar novamente.
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => refetch()}
            >
              Tentar novamente
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <TermsDraftEditorPage
      key={fromId ?? 'new'}
      prefillFrom={sourceVersion ?? null}
    />
  )
}

export default function NovoTermoDeUsoPage() {
  return (
    <Suspense
      fallback={
        <div
          className="page-content flex items-center justify-center"
          role="status"
          aria-label="Carregando editor"
        >
          <Spinner className="size-6" />
        </div>
      }
    >
      <NewTermsVersionContent />
    </Suspense>
  )
}
