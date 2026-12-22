export type NotificationTone = 'info' | 'warning' | 'level' | 'common' | 'magic' | 'rare' | 'legendary'

export interface Notifications {
  element: HTMLElement
  notify(text: string, tone?: NotificationTone, detail?: string): void
  clear(): void
  dispose(): void
}

const MAX_VISIBLE = 2
const DURATION_MS = 2800

export function createNotifications(container: HTMLElement): Notifications {
  const element = document.createElement('div')
  element.className = 'hud-notifications'
  element.setAttribute('role', 'status')
  element.setAttribute('aria-live', 'polite')
  container.append(element)
  const timers = new Set<ReturnType<typeof setTimeout>>()

  const remove = (toast: HTMLElement): void => {
    toast.classList.add('is-leaving')
    const timer = setTimeout(() => {
      toast.remove()
      timers.delete(timer)
    }, 220)
    timers.add(timer)
  }

  return {
    element,
    notify(text, tone = 'info', detail) {
      const toast = document.createElement('div')
      toast.className = `hud-toast hud-toast-${tone}`
      const title = document.createElement('strong')
      title.textContent = text
      toast.append(title)
      if (detail) {
        const sub = document.createElement('span')
        sub.textContent = detail
        toast.append(sub)
      }
      element.append(toast)
      while (element.children.length > MAX_VISIBLE) element.firstElementChild?.remove()
      const timer = setTimeout(() => {
        timers.delete(timer)
        remove(toast)
      }, DURATION_MS)
      timers.add(timer)
    },
    clear() {
      for (const timer of timers) clearTimeout(timer)
      timers.clear()
      element.replaceChildren()
    },
    dispose() {
      for (const timer of timers) clearTimeout(timer)
      timers.clear()
      element.remove()
    },
  }
}
