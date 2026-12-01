import { useMutation } from '@tanstack/react-query'
import { useEffect } from 'react'

import { Spinner } from '@/components/custom/spinner'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { useCarPathsSearchParams } from '@/hooks/useParams/useCarPathsSearchParams'
import { generateTrendsPDFReport } from '@/http/cars/trends/generate-trends-pdf-report'
import { downloadFile } from '@/utils/download-file'

interface TrendsReportDownloadProgressAlertProps {
  open: boolean
  setOpen: (open: boolean) => void
  analisesAprofundadas: boolean
}

export default function TrendsReportDownloadProgressAlert({
  open,
  setOpen,
  analisesAprofundadas,
}: TrendsReportDownloadProgressAlertProps) {
  const { formattedSearchParams } = useCarPathsSearchParams()
  if (!formattedSearchParams)
    throw new Error('formattedSearchParams is required')

  const { mutate, reset, isPending, isError } = useMutation({
    mutationFn: () =>
      generateTrendsPDFReport({
        plate: formattedSearchParams.plate,
        startTime: formattedSearchParams.from,
        endTime: formattedSearchParams.to,
        analisesAprofundadas,
      }),
    onSuccess: (result) => {
      downloadFile(result.blob, result.filename)
      setOpen(false)
    },
  })

  useEffect(() => {
    if (open) {
      mutate()
    } else {
      reset()
    }
  }, [open, mutate, reset])

  if (!open) return null

  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogTitle className="sr-only">
          Relatório de Tendências
        </AlertDialogTitle>
        <AlertDialogDescription className="sr-only">
          Status da geração do relatório de tendências em PDF.
        </AlertDialogDescription>
        <div className="flex flex-col items-center justify-center gap-3">
          {isError ? (
            <>
              <p className="text-center text-red-500">
                Erro ao gerar relatório de tendências. Por favor, tente
                novamente.
              </p>
              <div className="mt-2 flex w-full justify-end">
                <Button onClick={() => setOpen(false)} type="button">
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
      </AlertDialogContent>
    </AlertDialog>
  )
}
