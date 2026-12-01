import { api } from '@/lib/api'

export interface GenerateTrendsPDFReportRequest {
  plate: string
  startTime: string
  endTime: string
  /**
   * As análises padrão (seções 1 e 2) sempre entram. As aprofundadas (seções 3 a 5: hiatos,
   * viagens e permanências) saem com `false`; o quadro resumo traz os achados de todas.
   */
  analisesAprofundadas: boolean
}

export interface GenerateTrendsPDFReportResponse {
  blob: Blob
  filename: string
}

export async function generateTrendsPDFReport({
  plate,
  startTime,
  endTime,
  analisesAprofundadas,
}: GenerateTrendsPDFReportRequest): Promise<GenerateTrendsPDFReportResponse> {
  const response = await api.post(
    '/pdf/trends-report',
    {
      plate,
      start_time: startTime,
      end_time: endTime,
      analises_aprofundadas: analisesAprofundadas,
    },
    {
      responseType: 'blob',
    },
  )

  const disposition = response.headers?.['content-disposition'] as
    | string
    | undefined
  let filename = `relatorio_tendencias_${plate.toUpperCase()}.pdf`

  if (disposition && disposition.includes('filename=')) {
    const match = disposition.match(/filename="?([^";]+)"?/)
    if (match && match[1]) {
      filename = match[1]
    }
  }

  return {
    blob: response.data as Blob,
    filename,
  }
}
