import { AlertCircle } from 'lucide-react'

import { Spinner } from '@/components/custom/spinner'
import { Button } from '@/components/ui/button'
import { DialogDescription, DialogTitle } from '@/components/ui/dialog'

interface TrendsReportDownloadProgressAlertProps {
  isPending: boolean
  isError: boolean
  error: Error | null
  onClose: () => void
}

export default function TrendsReportDownloadProgressAlert({
  isPending,
  isError,
  error,
  onClose,
}: TrendsReportDownloadProgressAlertProps) {
  return (
    <>
      <DialogTitle className="sr-only">Relatório de Tendências</DialogTitle>
      <DialogDescription className="sr-only">
        Status da geração do relatório de tendências em PDF.
      </DialogDescription>
      <div className="flex flex-col items-center justify-center gap-3">
        {isError ? (
          <>
            <AlertCircle className="size-7 text-destructive" />
            <p className="text-center text-sm font-semibold text-foreground">
              Não foi possível gerar o relatório
            </p>
            <p className="text-center text-xs leading-relaxed text-muted-foreground">
              {error?.message ||
                'Erro ao gerar relatório de tendências. Por favor, tente novamente.'}
            </p>
            <div className="mt-2 flex w-full justify-end">
              <Button onClick={onClose} type="button">
                Fechar
              </Button>
            </div>
          </>
        ) : (
          <>
            <Spinner className="size-8" />
            <p className="text-center">
              {isPending
                ? 'Gerando relatório de tendências...'
                : 'Finalizando download...'}
            </p>
          </>
        )}
      </div>
    </>
  )
}
