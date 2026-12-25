import { useSyncExternalStore } from 'react'

export type NoticeState = NotificationPermission | 'unsupported'

const listeners = new Set<() => void>()

const current = (): NoticeState =>
  'Notification' in window && 'serviceWorker' in navigator ? Notification.permission : 'unsupported'

export async function askForNotices(): Promise<void> {
  await Notification.requestPermission()
  for (const listener of listeners) listener()
}

export function useNoticeState(): NoticeState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    current,
    () => 'unsupported',
  )
}

/** Phones only show notices that come from a service worker, so all of them do. */
export async function notify(title: string, body: string, tag: string): Promise<void> {
  if (current() !== 'granted') return
  const worker = await navigator.serviceWorker.ready
  await worker.showNotification(title, { body, tag, icon: '/icon-192.png' })
}
