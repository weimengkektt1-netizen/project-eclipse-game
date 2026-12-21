interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null
  webkitFullscreenEnabled?: boolean
  webkitExitFullscreen?: () => Promise<void> | void
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void
}

export type FullscreenToggleResult = 'entered' | 'exited' | 'unsupported' | 'error'

export function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false
  const doc = document as FullscreenDocument
  const el = document.documentElement as FullscreenElement
  return Boolean(
    doc.fullscreenEnabled
    || doc.webkitFullscreenEnabled
    || typeof el.requestFullscreen === 'function'
    || typeof el.webkitRequestFullscreen === 'function',
  )
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false
  const doc = document as FullscreenDocument
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement)
}

export async function toggleFullscreen(
  target: HTMLElement = document.documentElement,
): Promise<FullscreenToggleResult> {
  if (!isFullscreenSupported()) return 'unsupported'
  const doc = document as FullscreenDocument
  const el = target as FullscreenElement
  try {
    if (isFullscreenActive()) {
      if (typeof doc.exitFullscreen === 'function') await doc.exitFullscreen()
      else if (typeof doc.webkitExitFullscreen === 'function') await doc.webkitExitFullscreen()
      return 'exited'
    }
    if (typeof el.requestFullscreen === 'function') {
      await el.requestFullscreen()
    } else if (typeof el.webkitRequestFullscreen === 'function') {
      await el.webkitRequestFullscreen()
    } else {
      return 'unsupported'
    }
    // Best-effort landscape lock on mobile devices after entering fullscreen
    try {
      const orientation = screen.orientation as ScreenOrientation & { lock?: (mode: string) => Promise<void> }
      if (orientation && typeof orientation.lock === 'function') {
        await orientation.lock('landscape').catch(() => {})
      }
    } catch {
      // Orientation lock is optional and ignored on desktop browsers.
    }
    return 'entered'
  } catch {
    return 'error'
  }
}

export function subscribeFullscreenChange(listener: (active: boolean) => void): () => void {
  if (typeof document === 'undefined') return () => {}
  const handler = () => listener(isFullscreenActive())
  document.addEventListener('fullscreenchange', handler)
  document.addEventListener('webkitfullscreenchange', handler)
  return () => {
    document.removeEventListener('fullscreenchange', handler)
    document.removeEventListener('webkitfullscreenchange', handler)
  }
}
