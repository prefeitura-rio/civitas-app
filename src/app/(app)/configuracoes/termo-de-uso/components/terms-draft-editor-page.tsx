'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, ArrowLeft, Save, Send } from 'lucide-react'
import { useRouter } from 'next/navigation'
import React, { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { InputError } from '@/components/custom/input-error'
import { TermsDocumentView } from '@/components/terms/terms-document-view'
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
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import {
  useCreateTermsDraft,
  usePublishTermsVersion,
  useUpdateTermsDraft,
} from '@/hooks/useQueries/useTermsVersions'
import type {
  TermsVersionDetail,
  TermsVersionPayload,
} from '@/http/terms-of-use/types'
import { isApiError } from '@/lib/api'
import {
  computeSha256Hex,
  normalizeCanonicalMarkdown,
} from '@/lib/terms-of-use/canonical-markdown'

import { TermsMarkdownEditor } from './terms-markdown-editor'
import { TermsStatusBadge } from './terms-status-badge'

const termsDraftSchema = z.object({
  version: z
    .string()
    .trim()
    .min(1, 'Informe a versão (ex: 1.0.0).')
    .refine((val) => !/\s/.test(val), {
      message: 'A versão não pode conter espaços.',
    }),
  title: z.string().trim().min(1, 'Informe o título do termo.'),
  subtitle: z.string().optional(),
  effective_label: z.string().trim().min(1, 'Informe o texto de vigência.'),
  change_summary: z.string().optional(),
  content_markdown: z
    .string()
    .refine((val) => normalizeCanonicalMarkdown(val).length > 0, {
      message: 'O conteúdo do termo não pode estar vazio.',
    }),
})

type TermsDraftFormValues = z.infer<typeof termsDraftSchema>

export interface TermsDraftEditorPageProps {
  initialDraft?: TermsVersionDetail | null
  prefillFrom?: TermsVersionDetail | null
}

function buildInitialValues(
  initialDraft?: TermsVersionDetail | null,
  prefillFrom?: TermsVersionDetail | null,
): TermsDraftFormValues {
  if (initialDraft) {
    return {
      version: initialDraft.version,
      title: initialDraft.title,
      subtitle: initialDraft.subtitle ?? '',
      effective_label: initialDraft.effective_label,
      change_summary: initialDraft.change_summary ?? '',
      content_markdown: initialDraft.content_markdown,
    }
  }

  if (prefillFrom) {
    return {
      version: '',
      title: prefillFrom.title,
      subtitle: prefillFrom.subtitle ?? '',
      effective_label: prefillFrom.effective_label,
      change_summary: '',
      content_markdown: prefillFrom.content_markdown,
    }
  }

  return {
    version: '',
    title: '',
    subtitle: '',
    effective_label: '',
    change_summary: '',
    content_markdown: '',
  }
}

function toPayload(values: TermsDraftFormValues): TermsVersionPayload {
  return {
    version: values.version.trim(),
    title: values.title.trim(),
    subtitle: values.subtitle?.trim() || null,
    effective_label: values.effective_label.trim(),
    change_summary: values.change_summary?.trim() || null,
    content_markdown: normalizeCanonicalMarkdown(values.content_markdown),
  }
}

function extractTermsApiErrorMessage(error: unknown, fallback: string): string {
  if (isApiError(error)) {
    const data = error.response?.data as
      | { detail?: unknown; message?: unknown }
      | undefined
    const detail = data?.detail
    if (typeof detail === 'string' && detail.trim()) {
      return detail.trim()
    }
    if (Array.isArray(detail) && detail.length > 0) {
      const joined = detail
        .map((item) =>
          item && typeof item === 'object' && 'msg' in item
            ? String((item as { msg: unknown }).msg)
            : null,
        )
        .filter(Boolean)
        .join('; ')
      if (joined) {
        return joined
      }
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

export function TermsDraftEditorPage({
  initialDraft = null,
  prefillFrom = null,
}: TermsDraftEditorPageProps) {
  const router = useRouter()
  const createDraftMutation = useCreateTermsDraft()
  const updateDraftMutation = useUpdateTermsDraft()
  const publishMutation = usePublishTermsVersion()

  const [persistedDraftId, setPersistedDraftId] = useState<string | null>(
    initialDraft?.id ?? null,
  )
  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>('editor')
  const [previewSha256, setPreviewSha256] = useState<string | null>(null)
  const [apiError, setApiError] = useState<string | null>(null)
  const [publishDialogOpen, setPublishDialogOpen] = useState(false)
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false)

  const {
    register,
    control,
    handleSubmit,
    watch,
    trigger,
    getValues,
    reset,
    formState: { errors, isDirty },
  } = useForm<TermsDraftFormValues>({
    resolver: zodResolver(termsDraftSchema),
    defaultValues: buildInitialValues(initialDraft, prefillFrom),
  })

  const watchedTitle = watch('title')
  const watchedSubtitle = watch('subtitle')
  const watchedVersion = watch('version')
  const watchedEffectiveLabel = watch('effective_label')
  const watchedMarkdown = watch('content_markdown')

  const isSubmitting =
    createDraftMutation.isPending ||
    updateDraftMutation.isPending ||
    publishMutation.isPending

  useEffect(() => {
    if (activeTab !== 'preview') {
      return
    }
    let cancelled = false
    computeSha256Hex(watchedMarkdown || '').then((hash) => {
      if (!cancelled) {
        setPreviewSha256(hash)
      }
    })
    return () => {
      cancelled = true
    }
  }, [activeTab, watchedMarkdown])

  const handleSaveDraft = async (values: TermsDraftFormValues) => {
    setApiError(null)
    const payload = toPayload(values)

    try {
      if (!persistedDraftId) {
        const created = await createDraftMutation.mutateAsync(payload)
        setPersistedDraftId(created.id)
        reset(buildInitialValues(created))
        toast.success(`Rascunho v${created.version} salvo com sucesso.`)
        router.replace(`/configuracoes/termo-de-uso/${created.id}`)
      } else {
        const updated = await updateDraftMutation.mutateAsync({
          id: persistedDraftId,
          payload,
        })
        reset(buildInitialValues(updated))
        toast.success(`Rascunho v${updated.version} atualizado com sucesso.`)
      }
    } catch (error) {
      const message = extractTermsApiErrorMessage(
        error,
        'Não foi possível salvar o rascunho do Termo de Uso.',
      )
      setApiError(message)
      toast.error(message)
    }
  }

  const handleOpenPublishDialog = async () => {
    setApiError(null)
    const valid = await trigger()
    if (!valid) {
      return
    }
    setPublishDialogOpen(true)
  }

  const handleConfirmPublish = async (
    event: React.MouseEvent<HTMLButtonElement>,
  ) => {
    event.preventDefault()
    if (isSubmitting) {
      return
    }

    setApiError(null)
    const payload = toPayload(getValues())
    let targetId = persistedDraftId
    let createdDuringPublish = false

    try {
      if (!targetId) {
        const created = await createDraftMutation.mutateAsync(payload)
        targetId = created.id
        createdDuringPublish = true
        setPersistedDraftId(created.id)
        reset(buildInitialValues(created))
      } else if (isDirty) {
        const updated = await updateDraftMutation.mutateAsync({
          id: targetId,
          payload,
        })
        reset(buildInitialValues(updated))
      }
    } catch (error) {
      const message = extractTermsApiErrorMessage(
        error,
        'Não foi possível salvar o rascunho antes da publicação.',
      )
      setApiError(message)
      toast.error(message)
      setPublishDialogOpen(false)
      return
    }

    try {
      await publishMutation.mutateAsync(targetId)
    } catch (error) {
      if (createdDuringPublish) {
        router.replace(`/configuracoes/termo-de-uso/${targetId}`)
      }
      const message = extractTermsApiErrorMessage(
        error,
        'Não foi possível publicar esta versão do Termo de Uso.',
      )
      setApiError(message)
      toast.error(message)
      setPublishDialogOpen(false)
      return
    }

    toast.success(
      `Versão v${payload.version} publicada! Leia e aceite a nova versão para continuar.`,
    )
    setPublishDialogOpen(false)
    router.replace('/termo-de-uso')
    router.refresh()
  }

  const handleBack = () => {
    if (isDirty) {
      setDiscardDialogOpen(true)
      return
    }
    router.push('/configuracoes/termo-de-uso')
  }

  const isEditing = Boolean(persistedDraftId)

  return (
    <div className="page-content space-y-6 overflow-y-auto">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={isSubmitting}
            onClick={handleBack}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Voltar</span>
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="scroll-m-0 text-2xl font-bold tracking-tight text-foreground lg:text-2xl">
                {isEditing
                  ? `Editar rascunho${watchedVersion ? ` v${watchedVersion}` : ''}`
                  : 'Nova versão do Termo de Uso'}
              </h1>
              <TermsStatusBadge status="draft" />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {prefillFrom && !isEditing
                ? `Baseado na versão v${prefillFrom.version}. Defina o novo identificador de versão e revise o texto antes de publicar.`
                : 'Edite os metadados e o conteúdo do termo no editor visual antes de publicar.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="gap-2"
            disabled={isSubmitting}
            onClick={handleSubmit(handleSaveDraft)}
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>
              {createDraftMutation.isPending || updateDraftMutation.isPending
                ? 'Salvando...'
                : 'Salvar rascunho'}
            </span>
          </Button>
          <Button
            type="button"
            className="gap-2"
            disabled={isSubmitting}
            onClick={handleOpenPublishDialog}
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Publicar versão</span>
          </Button>
        </div>
      </header>

      {apiError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Erro ao processar solicitação</AlertTitle>
          <AlertDescription>{apiError}</AlertDescription>
        </Alert>
      ) : null}

      <form
        onSubmit={handleSubmit(handleSaveDraft)}
        className="space-y-6"
        noValidate
      >
        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-semibold">
              Metadados da versão
            </CardTitle>
            <CardDescription>
              Informações exibidas no cabeçalho do documento e no histórico de
              versões.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="terms-version">Versão *</Label>
              <Input
                id="terms-version"
                placeholder="ex: 2.0.0"
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.version)}
                {...register('version')}
              />
              <InputError message={errors.version?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="terms-effective-label">Vigência *</Label>
              <Input
                id="terms-effective-label"
                placeholder="ex: Vigente a partir de 01/01/2027"
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.effective_label)}
                {...register('effective_label')}
              />
              <InputError message={errors.effective_label?.message} />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="terms-title">Título *</Label>
              <Input
                id="terms-title"
                placeholder="ex: Termo de Uso da Plataforma CIVITAS"
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.title)}
                {...register('title')}
              />
              <InputError message={errors.title?.message} />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="terms-subtitle">Subtítulo</Label>
              <Input
                id="terms-subtitle"
                placeholder="ex: Condições gerais de acesso e sigilo institucional"
                disabled={isSubmitting}
                {...register('subtitle')}
              />
              <InputError message={errors.subtitle?.message} />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="terms-change-summary">
                Resumo das alterações
              </Label>
              <Textarea
                id="terms-change-summary"
                rows={2}
                placeholder="Descreva objetivamente o que mudou nesta versão (opcional)"
                disabled={isSubmitting}
                {...register('change_summary')}
              />
              <InputError message={errors.change_summary?.message} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-0">
            <CardTitle className="text-lg font-semibold">
              Conteúdo do documento *
            </CardTitle>
            <CardDescription>
              Use seções (H2) para gerar automaticamente o sumário lateral do
              leitor oficial.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <Tabs
              value={activeTab}
              onValueChange={(value) =>
                setActiveTab(value === 'preview' ? 'preview' : 'editor')
              }
            >
              <TabsList className="h-auto w-full justify-start rounded-none border-b bg-transparent p-0">
                <TabsTrigger
                  value="editor"
                  className="rounded-none border-b-2 border-transparent bg-transparent px-5 py-3 text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none"
                >
                  Editor visual
                </TabsTrigger>
                <TabsTrigger
                  value="preview"
                  className="rounded-none border-b-2 border-transparent bg-transparent px-5 py-3 text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none"
                >
                  Pré-visualização
                </TabsTrigger>
              </TabsList>

              <TabsContent value="editor" className="mt-4 space-y-2">
                <Controller
                  name="content_markdown"
                  control={control}
                  render={({ field }) => (
                    <TermsMarkdownEditor
                      value={field.value}
                      onChange={field.onChange}
                      disabled={isSubmitting}
                    />
                  )}
                />
                <InputError message={errors.content_markdown?.message} />
              </TabsContent>

              <TabsContent value="preview" className="mt-4">
                <div className="rounded-lg border bg-background">
                  <TermsDocumentView
                    title={watchedTitle?.trim() || 'Termo de Uso (sem título)'}
                    subtitle={watchedSubtitle?.trim() || null}
                    version={watchedVersion?.trim() || 'rascunho'}
                    effectiveLabel={
                      watchedEffectiveLabel?.trim() || 'Vigência não informada'
                    }
                    contentMarkdown={watchedMarkdown ?? ''}
                    contentSha256={previewSha256}
                    previewBadgeLabel="Pré-visualização"
                  />
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </form>

      <AlertDialog
        open={publishDialogOpen}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) {
            setPublishDialogOpen(false)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Publicar a versão {watchedVersion?.trim() || ''}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Todos os usuários do APP CIVITAS (incluindo você) precisarão ler e
              aceitar este termo antes de continuar usando o sistema. Após
              publicada, esta versão não poderá ser editada.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSubmitting}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isSubmitting}
              onClick={handleConfirmPublish}
            >
              {isSubmitting ? 'Publicando...' : 'Publicar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={discardDialogOpen} onOpenChange={setDiscardDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Descartar alterações não salvas?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Você possui alterações não salvas neste rascunho. Se voltar agora,
              as mudanças realizadas serão perdidas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continuar editando</AlertDialogCancel>
            <AlertDialogAction
              className={buttonVariants({ variant: 'destructive' })}
              onClick={() => router.push('/configuracoes/termo-de-uso')}
            >
              Descartar e voltar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
