import { isApiError } from '@/lib/api'

export function extractTermsApiErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (isApiError(error)) {
    const status = error.response?.status
    if (status !== undefined && status >= 500) {
      return fallback
    }

    const data = error.response?.data as
      | { detail?: unknown; message?: unknown }
      | undefined
    const detail = data?.detail

    if (typeof detail === 'string' && detail.trim()) {
      return detail.trim()
    }

    if (Array.isArray(detail) && detail.length > 0) {
      const joined = detail
        .map((item) => {
          if (typeof item === 'string' && item.trim()) {
            return item.trim()
          }
          if (item && typeof item === 'object' && 'msg' in item) {
            const msg = (item as { msg: unknown }).msg
            return typeof msg === 'string' && msg.trim() ? msg.trim() : null
          }
          return null
        })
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

    return fallback
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message.trim()
  }

  return fallback
}
