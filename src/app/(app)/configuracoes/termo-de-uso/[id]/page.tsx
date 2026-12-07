'use client'

import { AlertCircle, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Spinner } from '@/components/custom/spinner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useTermsVersion } from '@/hooks/useQueries/useTermsVersions'
import { isNotFoundError } from '@/utils/error-handlers'

import { TermsDraftEditorPage } from '../components/terms-draft-editor-page'
import { TermsVersionReadonlyView } from '../components/terms-version-readonly-view'

interface TermoDeUsoDetailPageProps {
  params: {
    id: string
  }
}

export default function TermoDeUsoDetailPage({
  params,
}: TermoDeUsoDetailPageProps) {
  const {
    data: version,
    isLoading,
    isError,
    error,
    refetch,
  } = useTermsVersion(params.id)

  if (isLoading) {
    return (
      <div
        className="page-content flex items-center justify-center"
        role="status"
        aria-label="Carregando versão do Termo de Uso"
      >
        <Spinner className="size-6" />
      </div>
    )
  }

  if (isError || !version) {
    const notFound = isNotFoundError(error)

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
            {notFound
              ? 'Versão do Termo de Uso não encontrada.'
              : 'Não foi possível carregar esta versão do Termo de Uso.'}
          </AlertTitle>
          <AlertDescription className="mt-2 flex flex-wrap items-center gap-3">
            <span>
              {notFound
                ? 'O registro solicitado pode ter sido excluído ou o identificador é inválido.'
                : 'Verifique sua conexão e tente novamente.'}
            </span>
            {!notFound ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => refetch()}
              >
                Tentar novamente
              </Button>
            ) : null}
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  if (version.status === 'draft') {
    return <TermsDraftEditorPage key={version.id} initialDraft={version} />
  }

  return <TermsVersionReadonlyView version={version} />
}
