'use client'

import type { ColumnDef } from '@tanstack/react-table'
import { CopyPlus, Eye, Pencil, PowerOff, Send, Trash2 } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Button } from '@/components/ui/button'
import type { TermsVersionSummary } from '@/http/terms-of-use/types'
import { shortSha256 } from '@/lib/terms-of-use/canonical-markdown'

import { TermsStatusBadge } from './terms-status-badge'

export function formatTermsDateTime(value: string | null | undefined): string {
  if (!value) {
    return '—'
  }
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return value
  }
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(parsed)
}

interface CreateTermsVersionsColumnsOptions {
  onRequestPublish: (version: TermsVersionSummary) => void
  onRequestDeactivate: (version: TermsVersionSummary) => void
  onRequestDelete: (version: TermsVersionSummary) => void
}

export function createTermsVersionsColumns({
  onRequestPublish,
  onRequestDeactivate,
  onRequestDelete,
}: CreateTermsVersionsColumnsOptions): ColumnDef<TermsVersionSummary>[] {
  return [
    {
      accessorKey: 'version',
      header: 'Versão',
      cell: ({ row }) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-mono text-sm font-semibold text-foreground">
            v{row.original.version}
          </span>
          <span className="max-w-[220px] truncate text-xs text-muted-foreground">
            {row.original.title}
          </span>
        </div>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <TermsStatusBadge status={row.original.status} />,
    },
    {
      accessorKey: 'effective_label',
      header: 'Vigência',
      cell: ({ row }) => (
        <span className="text-sm text-foreground/90">
          {row.original.effective_label}
        </span>
      ),
    },
    {
      accessorKey: 'change_summary',
      header: 'Alterações',
      cell: ({ row }) => (
        <span className="line-clamp-2 max-w-[260px] text-sm text-muted-foreground">
          {row.original.change_summary?.trim() || '—'}
        </span>
      ),
    },
    {
      accessorKey: 'updated_at',
      header: 'Atualizado em',
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatTermsDateTime(row.original.updated_at)}
        </span>
      ),
    },
    {
      accessorKey: 'content_sha256',
      header: 'SHA-256',
      cell: ({ row }) =>
        row.original.content_sha256 ? (
          <span
            className="whitespace-nowrap font-mono text-xs text-muted-foreground"
            title={row.original.content_sha256}
          >
            {shortSha256(row.original.content_sha256)}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      id: 'actions',
      header: () => <div className="text-right">Ações</div>,
      cell: ({ row }) => {
        const item = row.original
        const encodedId = encodeURIComponent(item.id)

        return (
          <div className="flex items-center justify-end gap-1.5">
            {item.status === 'draft' ? (
              <>
                <Button asChild variant="outline" size="sm" className="gap-1.5">
                  <Link href={`/configuracoes/termo-de-uso/${encodedId}`}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Editar</span>
                  </Link>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => onRequestPublish(item)}
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Publicar</span>
                </Button>
                <Button asChild variant="ghost" size="sm" className="gap-1.5">
                  <Link
                    href={`/configuracoes/termo-de-uso/novo?from=${encodedId}`}
                  >
                    <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Duplicar</span>
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => onRequestDelete(item)}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Excluir</span>
                </Button>
              </>
            ) : (
              <>
                <Button asChild variant="outline" size="sm" className="gap-1.5">
                  <Link href={`/configuracoes/termo-de-uso/${encodedId}`}>
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Visualizar</span>
                  </Link>
                </Button>
                <Button asChild variant="ghost" size="sm" className="gap-1.5">
                  <Link
                    href={`/configuracoes/termo-de-uso/novo?from=${encodedId}`}
                  >
                    <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Duplicar</span>
                  </Link>
                </Button>
                {item.status === 'published' ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => onRequestDeactivate(item)}
                  >
                    <PowerOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Desativar</span>
                  </Button>
                ) : null}
              </>
            )}
          </div>
        )
      },
    },
  ]
}
