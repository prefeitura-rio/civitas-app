import React from 'react'

import { Badge } from '@/components/ui/badge'
import type { TermsVersionStatus } from '@/http/terms-of-use/types'
import { cn } from '@/lib/utils'

interface TermsStatusBadgeProps {
  status: TermsVersionStatus
  className?: string
}

export function TermsStatusBadge({ status, className }: TermsStatusBadgeProps) {
  if (status === 'published') {
    return (
      <Badge
        variant="outline"
        className={cn(
          'border-primary/30 bg-primary/15 text-primary hover:bg-primary/20',
          className,
        )}
      >
        Vigente
      </Badge>
    )
  }

  if (status === 'draft') {
    return (
      <Badge
        variant="outline"
        className={cn(
          'border-amber-500/30 bg-amber-500/15 text-amber-400 hover:bg-amber-500/20',
          className,
        )}
      >
        Rascunho
      </Badge>
    )
  }

  return (
    <Badge variant="secondary" className={className}>
      Inativa
    </Badge>
  )
}
