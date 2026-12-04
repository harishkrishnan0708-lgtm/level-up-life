/**
 * When a daily reminder is due, and what it says. Shared by the game, which saves each player's reminder, and by the
 * sender that runs on a schedule and pushes the notifications, so both agree on the rules.
 */

/** A player's reminder, as saved on the server. */
export interface Reminder {
  /** The time of day to be reminded, as "HH:MM" on a 24-hour clock, in the player's own time zone. */
  time: string
  /** The player's time zone, such as "America/Chicago". */
  timeZone: string
  /** The day (YYYY-MM-DD, in their time zone) on which every quest was done, so no reminder is needed. */
  doneDay?: string | null
  /** The last day a reminder was sent, so it is sent only once a day. */
  lastSentDay?: string | null
  /** The hero's current streak, in days, for the message. */
  streak?: number
  /** The hero's name, for the message. */
  name?: string
}

/** How long after its time a reminder may still go out, in minutes, in case the sender runs late. */
export const LATE_WINDOW_MINUTES = 120

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/

/** Whether text is a time of day like "19:30". */
export function isReminderTime(text: string): boolean {
  return TIME_PATTERN.test(text)
}

/** What day and minute of the day it is in a time zone, at a given moment. */
export function localClock(now: Date, timeZone: string): { day: string; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const part = (type: string) => parts.find((candidate) => candidate.type === type)?.value ?? '00'
  return { day: `${part('year')}-${part('month')}-${part('day')}`, minutes: Number(part('hour')) * 60 + Number(part('minute')) }
}

/** Whether a reminder should be sent now: its time has come today, it hasn't gone yet, and the quests aren't all done. */
export function reminderDue(reminder: Reminder, now: Date): boolean {
  const match = TIME_PATTERN.exec(reminder.time)
  if (!match) {
    return false
  }
  let clock: { day: string; minutes: number }
  try {
    clock = localClock(now, reminder.timeZone)
  } catch {
    // An unknown time zone can't be scheduled.
    return false
  }
  if (reminder.lastSentDay === clock.day || reminder.doneDay === clock.day) {
    return false
  }
  const target = Number(match[1]) * 60 + Number(match[2])
  return clock.minutes >= target && clock.minutes < target + LATE_WINDOW_MINUTES
}

/** The notification itself. */
export function reminderMessage(reminder: Reminder): { title: string; body: string } {
  const name = reminder.name?.trim() || 'Hero'
  const streak = reminder.streak ?? 0
  return {
    title: 'Your quests are waiting',
    body: streak > 0 ? `Keep your ${streak}-day streak alive, ${name}!` : `Finish a quest today and start a streak, ${name}.`,
  }
}
