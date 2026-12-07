'use client'

import { ArrowLeft, CopyPlus } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { TermsDocumentView } from '@/components/terms/terms-document-view'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { TermsVersionDetail } from '@/http/terms-of-use/types'

import { TermsStatusBadge } from './terms-status-badge'
import { formatTermsDateTime } from './terms-versions-columns'

interface TermsVersionReadonlyViewProps {
  version: TermsVersionDetail
}

export function TermsVersionReadonlyView({
  version,
}: TermsVersionReadonlyViewProps) {
  return (
    <div className="page-content space-y-6 overflow-y-auto">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href="/configuracoes/termo-de-uso">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Voltar</span>
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="scroll-m-0 text-2xl font-bold tracking-tight text-foreground lg:text-2xl">
              Versão v{version.version}
            </h1>
            <TermsStatusBadge status={version.status} />
          </div>
        </div>

        <Button asChild className="gap-2 self-start sm:self-auto">
          <Link
            href={`/configuracoes/termo-de-uso/novo?from=${encodeURIComponent(version.id)}`}
          >
            <CopyPlus className="h-4 w-4" aria-hidden="true" />
            <span>Duplicar para novo rascunho</span>
          </Link>
        </Button>
      </header>

      <Card>
        <CardContent className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Vigência
            </p>
            <p className="mt-1 text-sm text-foreground">
              {version.effective_label}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Publicado em
            </p>
            <p className="mt-1 text-sm text-foreground">
              {formatTermsDateTime(version.published_at)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {version.deactivated_at ? 'Desativado em' : 'Atualizado em'}
            </p>
            <p className="mt-1 text-sm text-foreground">
              {version.deactivated_at
                ? formatTermsDateTime(version.deactivated_at)
                : formatTermsDateTime(version.updated_at)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Aceites registrados
            </p>
            <p className="mt-1 text-sm text-foreground">
              {typeof version.acceptance_count === 'number'
                ? version.acceptance_count
                : '—'}
            </p>
          </div>
          {version.change_summary ? (
            <div className="sm:col-span-2 lg:col-span-4">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Resumo das alterações
              </p>
              <p className="mt-1 text-sm text-foreground/90">
                {version.change_summary}
              </p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <div className="rounded-lg border bg-background">
        <TermsDocumentView
          title={version.title}
          subtitle={version.subtitle}
          version={version.version}
          effectiveLabel={version.effective_label}
          contentMarkdown={version.content_markdown}
          contentSha256={version.content_sha256}
        />
      </div>
    </div>
  )
}
