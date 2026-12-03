import axios from 'axios'

import { api } from '@/lib/api'

export const TRENDS_REPORT_MIN_DAYS = 7
export const TRENDS_REPORT_MAX_DAYS = 366

const MS_PER_DAY = 24 * 60 * 60 * 1000

export function getTrendsPeriodValidationError(
  startTime: string,
  endTime: string,
): string | null {
  const startMs = Date.parse(startTime)
  const endMs = Date.parse(endTime)
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return null
  }
  const diffDays = (endMs - startMs) / MS_PER_DAY
  if (diffDays < TRENDS_REPORT_MIN_DAYS) {
    return `O Relatório de Tendências exige um período mínimo de ${TRENDS_REPORT_MIN_DAYS} dias (1 semana). Amplie o período da busca ou utilize o Relatório de Pontos de Detecção (viagens).`
  }
  if (diffDays > TRENDS_REPORT_MAX_DAYS) {
    return `O Relatório de Tendências aceita um período máximo de ${TRENDS_REPORT_MAX_DAYS} dias (1 ano). Reduza o período da busca para gerar o relatório.`
  }
  return null
}

function extractDetailFromPayload(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null
  const detail = (payload as { detail?: unknown }).detail
  if (typeof detail === 'string' && detail.trim()) {
    return detail.trim()
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as { msg?: unknown }
    if (typeof first?.msg === 'string' && first.msg.trim()) {
      return first.msg.replace(/^Value error,\s*/i, '').trim()
    }
  }
  return null
}

async function extractApiErrorMessage(err: unknown): Promise<string | null> {
  if (!axios.isAxiosError(err)) return null
  const data = err.response?.data
  if (!data) return null

  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    try {
      const text = await data.text()
      const parsed = JSON.parse(text)
      return extractDetailFromPayload(parsed)
    } catch {
      return null
    }
  }

  return extractDetailFromPayload(data)
}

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
  try {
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
  } catch (err) {
    const apiMessage = await extractApiErrorMessage(err)
    if (apiMessage) {
      throw new Error(apiMessage)
    }
    throw err
  }
}
