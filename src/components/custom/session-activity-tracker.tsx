'use client'

import { useEffect } from 'react'

import {
  isTransientHttpStatus,
  reportApiOutage,
  reportApiRecovered,
} from '@/lib/api-outage-store'
import { readResponseErrorCode } from '@/lib/auth-session-end'
import { redirectToSignIn } from '@/lib/session-redirect'

const TOUCH_INTERVAL_MS = 5 * 60 * 1000
const RETRY_COOLDOWN_MS = 30 * 1000

export function SessionActivityTracker() {
  useEffect(() => {
    let nextAllowedTouchAt = 0

    async function touchSession() {
      const now = Date.now()
      if (now < nextAllowedTouchAt) {
        return
      }

      nextAllowedTouchAt = now + TOUCH_INTERVAL_MS

      try {
        const response = await fetch('/api/auth/session-touch', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
          },
        })

        if (response.status === 401) {
          redirectToSignIn(await readResponseErrorCode(response))
          return
        }

        if (response.ok) {
          reportApiRecovered()
          return
        }

        if (isTransientHttpStatus(response.status)) {
          reportApiOutage()
        }

        nextAllowedTouchAt = Date.now() + RETRY_COOLDOWN_MS
      } catch {
        reportApiOutage()
        nextAllowedTouchAt = Date.now() + RETRY_COOLDOWN_MS
      }
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        touchSession().catch(() => {
          // no-op
        })
      }
    }

    const onFocus = () => {
      touchSession().catch(() => {
        // no-op
      })
    }

    const onInteraction = () => {
      touchSession().catch(() => {
        // no-op
      })
    }

    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibilityChange)
    document.addEventListener('click', onInteraction)
    document.addEventListener('keydown', onInteraction)
    document.addEventListener('submit', onInteraction)

    touchSession().catch(() => {
      // no-op
    })

    return () => {
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      document.removeEventListener('click', onInteraction)
      document.removeEventListener('keydown', onInteraction)
      document.removeEventListener('submit', onInteraction)
    }
  }, [])

  return null
}
