'use client'

import {
  AlertCircle,
  CopyPlus,
  Eye,
  FileText,
  Plus,
  PowerOff,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { Spinner } from '@/components/custom/spinner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import {
  useDeactivateTermsVersion,
  useDeleteTermsDraft,
  usePublishTermsVersion,
  useTermsVersions,
} from '@/hooks/useQueries/useTermsVersions'
import type { TermsVersionSummary } from '@/http/terms-of-use/types'
import { isApiError } from '@/lib/api'
import { shortSha256 } from '@/lib/terms-of-use/canonical-markdown'

import { TermsStatusBadge } from './terms-status-badge'
import {
  createTermsVersionsColumns,
  formatTermsDateTime,
} from './terms-versions-columns'

function extractTermsApiErrorMessage(error: unknown, fallback: string): string {
  if (isApiError(error)) {
    const data = error.response?.data as
      | { detail?: unknown; message?: unknown }
      | undefined
    const detail = data?.detail
    if (typeof detail === 'string' && detail.trim()) {
      return detail.trim()
    }
    if (
      detail &&
      typeof detail === 'object' &&
      ('mensagem' in detail || 'message' in detail || 'detail' in detail)
    ) {
      const msg =
        (detail as { mensagem?: unknown; message?: unknown; detail?: unknown })
          .mensagem ??
        (detail as { message?: unknown }).message ??
        (detail as { detail?: unknown }).detail
      if (typeof msg === 'string' && msg.trim()) {
        return msg.trim()
      }
    }
    if (typeof data?.message === 'string' && data.message.trim()) {
      return data.message.trim()
    }
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message.trim()
  }
  return fallback
}

export function TermsVersionsDashboard() {
  const router = useRouter()
  const {
    data: versions = [],
    isLoading,
    isError,
    refetch,
  } = useTermsVersions()
  const publishMutation = usePublishTermsVersion()
  const deactivateMutation = useDeactivateTermsVersion()
  const deleteMutation = useDeleteTermsDraft()

  const [publishTarget, setPublishTarget] =
    useState<TermsVersionSummary | null>(null)
  const [deactivateTarget, setDeactivateTarget] =
    useState<TermsVersionSummary | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<TermsVersionSummary | null>(
    null,
  )

  const activeVersion = useMemo(
    () => versions.find((item) => item.status === 'published') ?? null,
    [versions],
  )

  const columns = useMemo(
    () =>
      createTermsVersionsColumns({
        onRequestPublish: setPublishTarget,
        onRequestDeactivate: setDeactivateTarget,
        onRequestDelete: setDeleteTarget,
      }),
    [],
  )

  const handleConfirmPublish = async (
    event: React.MouseEvent<HTMLButtonElement>,
  ) => {
    event.preventDefault()
    if (!publishTarget || publishMutation.isPending) {
      return
    }

    try {
      await publishMutation.mutateAsync(publishTarget.id)
      toast.success(
        `Versão v${publishTarget.version} publicada! Leia e aceite a nova versão para continuar.`,
      )
      setPublishTarget(null)
      router.replace('/termo-de-uso')
      router.refresh()
    } catch (error) {
      toast.error(
        extractTermsApiErrorMessage(
          error,
          'Não foi possível publicar esta versão do Termo de Uso.',
        ),
      )
      setPublishTarget(null)
    }
  }

  const handleConfirmDeactivate = async (
    event: React.MouseEvent<HTMLButtonElement>,
  ) => {
    event.preventDefault()
    if (!deactivateTarget || deactivateMutation.isPending) {
      return
    }

    try {
      await deactivateMutation.mutateAsync(deactivateTarget.id)
      toast.success(
        `Versão v${deactivateTarget.version} desativada com sucesso.`,
      )
      setDeactivateTarget(null)
      router.refresh()
    } catch (error) {
      toast.error(
        extractTermsApiErrorMessage(
          error,
          'Não foi possível desativar esta versão do Termo de Uso.',
        ),
      )
      setDeactivateTarget(null)
    }
  }

  const handleConfirmDelete = async (
    event: React.MouseEvent<HTMLButtonElement>,
  ) => {
    event.preventDefault()
    if (!deleteTarget || deleteMutation.isPending) {
      return
    }

    try {
      await deleteMutation.mutateAsync(deleteTarget.id)
      toast.success(`Rascunho v${deleteTarget.version} excluído com sucesso.`)
      setDeleteTarget(null)
    } catch (error) {
      toast.error(
        extractTermsApiErrorMessage(
          error,
          'Não foi possível excluir este rascunho.',
        ),
      )
      setDeleteTarget(null)
    }
  }

  return (
    <div className="page-content space-y-6 overflow-y-auto">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="scroll-m-0 text-2xl font-bold tracking-tight text-foreground lg:text-2xl">
            Termo de Uso
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Gerencie versões, rascunhos e publicação do Termo de Uso do APP
            CIVITAS.
          </p>
        </div>

        <Button asChild className="gap-2 self-start sm:self-auto">
          <Link href="/configuracoes/termo-de-uso/novo">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nova versão</span>
          </Link>
        </Button>
      </header>

      {isError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>
            Não foi possível carregar as versões do Termo de Uso.
          </AlertTitle>
          <AlertDescription className="mt-2 flex flex-wrap items-center gap-3">
            <span>Verifique sua conexão ou permissões e tente novamente.</span>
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
      ) : isLoading ? (
        <div
          className="flex items-center justify-center py-16"
          role="status"
          aria-label="Carregando versões do Termo de Uso"
        >
          <Spinner className="size-6" />
        </div>
      ) : (
        <>
          {activeVersion ? (
            <Card data-testid="active-terms-card" className="border-primary/30">
              <CardHeader className="pb-4">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <TermsStatusBadge status="published" />
                      <span className="font-mono text-sm font-semibold text-foreground">
                        v{activeVersion.version}
                      </span>
                      {activeVersion.content_sha256 ? (
                        <Badge
                          variant="secondary"
                          className="font-mono text-xs"
                          title={activeVersion.content_sha256}
                        >
                          SHA-256: {shortSha256(activeVersion.content_sha256)}
                        </Badge>
                      ) : null}
                    </div>
                    <CardTitle className="text-xl font-semibold">
                      {activeVersion.title}
                    </CardTitle>
                    <CardDescription className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>{activeVersion.effective_label}</span>
                      {activeVersion.published_at ? (
                        <>
                          <span aria-hidden="true">•</span>
                          <span>
                            Publicado em{' '}
                            {formatTermsDateTime(activeVersion.published_at)}
                          </span>
                        </>
                      ) : null}
                    </CardDescription>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                    >
                      <Link
                        href={`/configuracoes/termo-de-uso/${activeVersion.id}`}
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        <span>Visualizar</span>
                      </Link>
                    </Button>
                    <Button
                      asChild
                      variant="secondary"
                      size="sm"
                      className="gap-1.5"
                    >
                      <Link
                        href={`/configuracoes/termo-de-uso/novo?from=${activeVersion.id}`}
                      >
                        <CopyPlus className="h-4 w-4" aria-hidden="true" />
                        <span>Duplicar para rascunho</span>
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setDeactivateTarget(activeVersion)}
                    >
                      <PowerOff className="h-4 w-4" aria-hidden="true" />
                      <span>Desativar</span>
                    </Button>
                  </div>
                </div>
              </CardHeader>
              {activeVersion.change_summary ? (
                <CardContent className="pt-0">
                  <p className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">
                      Resumo das alterações:
                    </span>{' '}
                    {activeVersion.change_summary}
                  </p>
                </CardContent>
              ) : null}
            </Card>
          ) : (
            <Card data-testid="active-terms-card">
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="rounded-md border bg-background p-2.5 text-muted-foreground">
                    <FileText className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <CardTitle className="text-base font-semibold">
                      Nenhum termo de uso ativo no momento
                    </CardTitle>
                    <CardDescription>
                      Crie um novo rascunho ou publique uma versão existente
                      para exigir o aceite dos usuários do APP CIVITAS.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
            </Card>
          )}

          <section className="space-y-3" aria-label="Histórico de versões">
            <h2 className="border-none pb-0 text-lg font-semibold tracking-tight text-foreground">
              Histórico de versões
            </h2>
            <DataTable
              columns={columns}
              data={versions}
              isLoading={false}
              getRowId={(row) => row.id}
              tableClassName="min-w-[60rem]"
              emptyMessage="Nenhuma versão de Termo de Uso cadastrada até o momento."
            />
          </section>
        </>
      )}

      <AlertDialog
        open={Boolean(publishTarget)}
        onOpenChange={(open) => {
          if (!open && !publishMutation.isPending) {
            setPublishTarget(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Publicar a versão v{publishTarget?.version}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Todos os usuários do APP CIVITAS (incluindo você) precisarão ler e
              aceitar este termo antes de continuar usando o sistema. Após
              publicada, esta versão não poderá ser editada.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={publishMutation.isPending}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={publishMutation.isPending}
              onClick={handleConfirmPublish}
            >
              {publishMutation.isPending ? 'Publicando...' : 'Publicar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={Boolean(deactivateTarget)}
        onOpenChange={(open) => {
          if (!open && !deactivateMutation.isPending) {
            setDeactivateTarget(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Desativar a versão v{deactivateTarget?.version}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Ao desativar esta versão, nenhum termo de uso ficará ativo no
              sistema e os usuários não serão solicitados a aceitar um novo
              termo até que outra versão seja publicada.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deactivateMutation.isPending}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deactivateMutation.isPending}
              onClick={handleConfirmDeactivate}
              className={buttonVariants({ variant: 'destructive' })}
            >
              {deactivateMutation.isPending ? 'Desativando...' : 'Desativar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleteMutation.isPending) {
            setDeleteTarget(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Excluir rascunho v{deleteTarget?.version}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação removerá permanentemente o rascunho e não poderá ser
              desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              onClick={handleConfirmDelete}
              className={buttonVariants({ variant: 'destructive' })}
            >
              {deleteMutation.isPending ? 'Excluindo...' : 'Excluir'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
