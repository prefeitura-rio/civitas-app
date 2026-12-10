import axios from 'axios'

export interface ApiOutageSnapshot {
  readonly isOutageActive: boolean
  readonly isDismissed: boolean
}

const SERVER_SNAPSHOT: ApiOutageSnapshot = Object.freeze({
  isOutageActive: false,
  isDismissed: false,
})

let currentSnapshot: ApiOutageSnapshot = SERVER_SNAPSHOT
const listeners = new Set<() => void>()

function emitChange() {
  listeners.forEach((listener) => listener())
}

function setSnapshot(isOutageActive: boolean, isDismissed: boolean) {
  if (
    currentSnapshot.isOutageActive === isOutageActive &&
    currentSnapshot.isDismissed === isDismissed
  ) {
    return
  }

  currentSnapshot =
    !isOutageActive && !isDismissed
      ? SERVER_SNAPSHOT
      : Object.freeze({ isOutageActive, isDismissed })
  emitChange()
}

export function getApiOutageSnapshot(): ApiOutageSnapshot {
  return currentSnapshot
}

export function getApiOutageServerSnapshot(): ApiOutageSnapshot {
  return SERVER_SNAPSHOT
}

export function subscribeApiOutage(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function reportApiOutage(): void {
  if (currentSnapshot.isOutageActive) {
    return
  }
  setSnapshot(true, false)
}

export function reportApiRecovered(): void {
  if (!currentSnapshot.isOutageActive && !currentSnapshot.isDismissed) {
    return
  }
  setSnapshot(false, false)
}

export function dismissApiOutageBanner(): void {
  if (!currentSnapshot.isOutageActive || currentSnapshot.isDismissed) {
    return
  }
  setSnapshot(true, true)
}

export function resetApiOutageStore(): void {
  currentSnapshot = SERVER_SNAPSHOT
  listeners.clear()
}

export function isTransientHttpStatus(status: number | undefined): boolean {
  return status === 502 || status === 503 || status === 504
}

export function isTransientApiError(error: unknown): boolean {
  if (axios.isCancel(error)) {
    return false
  }

  const maybeCanceled = error as
    | { code?: string; name?: string }
    | null
    | undefined
  if (
    maybeCanceled?.code === 'ERR_CANCELED' ||
    maybeCanceled?.name === 'AbortError' ||
    maybeCanceled?.name === 'CanceledError'
  ) {
    return false
  }

  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return true
    }
    return isTransientHttpStatus(error.response.status)
  }

  return false
}
