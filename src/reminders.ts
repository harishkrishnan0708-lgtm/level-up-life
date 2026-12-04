import { VAPID_PUBLIC_KEY } from './reminderConfig'
import { isReminderTime } from './reminderSchedule'

/**
 * The daily reminder on this phone: whether it can get one, turning it on and off, and keeping the sender told how
 * the day is going. Everything that talks to the server is loaded only when needed, so the game still works offline.
 */

const SETTINGS_KEY = 'level-up-life/reminder'
export const DEFAULT_REMINDER_TIME = '19:00'

/** Why this phone can't get reminders yet, or 'ready' if it can. */
export type ReminderSupport = 'ready' | 'not-set-up' | 'add-to-home-screen' | 'unsupported'

export function reminderSupport(): ReminderSupport {
  if (!VAPID_PUBLIC_KEY) {
    return 'not-set-up'
  }
  const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent)
  const fromHomeScreen = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  // An iPhone only lets an app send notifications once it's been added to the home screen and opened from there.
  if (iPhone && !fromHomeScreen) {
    return 'add-to-home-screen'
  }
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window ? 'ready' : 'unsupported'
}

/** The reminder time chosen on this phone, or null if reminders are off here. */
export function savedReminderTime(storage: Storage = window.localStorage): string | null {
  const saved = storage.getItem(SETTINGS_KEY)
  return saved && isReminderTime(saved) ? saved : null
}

/** The public key in the form the browser's push service wants it. */
function keyBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64Url + '='.repeat((4 - (base64Url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const bytes = new Uint8Array(new ArrayBuffer(raw.length))
  for (let index = 0; index < raw.length; index++) {
    bytes[index] = raw.charCodeAt(index)
  }
  return bytes
}

export interface DayProgress {
  name: string
  streak: number
  /** Today, if every quest is done; otherwise null. */
  doneDay: string | null
}

/**
 * Turns on the reminder for the signed-in player: asks permission to notify, subscribes this phone, and saves it.
 * Returns why it couldn't, or null once it's on.
 */
export async function turnOnReminder(time: string, progress: DayProgress): Promise<string | null> {
  if (!isReminderTime(time)) {
    return 'Pick a time for the reminder.'
  }
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    return 'Notifications are blocked for this app. Allow them in your phone’s settings, then try again.'
  }
  const online = await import('./online')
  const uid = await online.signedInUid()
  if (!uid) {
    return 'Sign in with Google first, so the reminder knows where to find you.'
  }
  let subscription: PushSubscription
  try {
    const registration = await navigator.serviceWorker.ready
    subscription =
      (await registration.pushManager.getSubscription()) ??
      (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) }))
  } catch (error) {
    return `Your phone wouldn’t set up notifications for this app (${reasonOf(error)}).`
  }
  try {
    await online.saveReminder(uid, { time, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...progress }, subscription.toJSON())
  } catch (error) {
    return reasonOf(error) === 'permission-denied'
      ? 'The server refused to save the reminder: its database rules need updating in the Firebase console.'
      : `Couldn’t save the reminder to the server (${reasonOf(error)}). Check your connection and try again.`
  }
  window.localStorage.setItem(SETTINGS_KEY, time)
  return null
}

/** A short, safe description of what went wrong, for the message the player sees: an error's code or name. */
function reasonOf(error: unknown): string {
  if (error && typeof error === 'object') {
    const { code, name } = error as { code?: unknown; name?: unknown }
    if (typeof code === 'string') {
      return code.replace(/^firestore\//, '')
    }
    if (typeof name === 'string') {
      return name
    }
  }
  return 'unknown error'
}

export async function turnOffReminder(): Promise<void> {
  window.localStorage.removeItem(SETTINGS_KEY)
  const registration = await navigator.serviceWorker.ready
  await (await registration.pushManager.getSubscription())?.unsubscribe()
  const online = await import('./online')
  const uid = await online.signedInUid()
  if (uid) {
    await online.deleteReminder(uid)
  }
}

/** Tells the sender how today is going, if reminders are on here; quietly does nothing offline or signed out. */
export async function syncReminderProgress(progress: DayProgress): Promise<void> {
  if (!savedReminderTime()) {
    return
  }
  try {
    const online = await import('./online')
    const uid = await online.signedInUid()
    if (uid) {
      await online.updateReminderProgress(uid, progress)
    }
  } catch {
    // Offline: the reminder may still go out today, which is better than a broken quest tap.
  }
}
