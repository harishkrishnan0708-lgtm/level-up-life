import { describe, expect, it } from 'vitest'
import { isReminderTime, localClock, reminderDue, reminderMessage, type Reminder } from './reminderSchedule'

// 7:00 pm in Chicago on 4 December 2026 (Chicago is six hours behind UTC in December).
const SEVEN_PM_CHICAGO = new Date('2026-12-05T01:00:00Z')
const reminder: Reminder = { time: '19:00', timeZone: 'America/Chicago', streak: 6, name: 'Harish' }

describe('daily reminders', () => {
  it('reads the clock in the player’s own time zone', () => {
    expect(localClock(SEVEN_PM_CHICAGO, 'America/Chicago')).toEqual({ day: '2026-12-04', minutes: 19 * 60 })
    expect(localClock(SEVEN_PM_CHICAGO, 'UTC')).toEqual({ day: '2026-12-05', minutes: 60 })
  })

  it('is due once its time comes, and stays due for a while in case the sender runs late', () => {
    expect(reminderDue(reminder, new Date('2026-12-05T00:59:00Z'))).toBe(false)
    expect(reminderDue(reminder, SEVEN_PM_CHICAGO)).toBe(true)
    expect(reminderDue(reminder, new Date('2026-12-05T02:30:00Z'))).toBe(true)
    expect(reminderDue(reminder, new Date('2026-12-05T03:01:00Z'))).toBe(false)
  })

  it('is sent only once a day', () => {
    expect(reminderDue({ ...reminder, lastSentDay: '2026-12-04' }, SEVEN_PM_CHICAGO)).toBe(false)
    expect(reminderDue({ ...reminder, lastSentDay: '2026-12-03' }, SEVEN_PM_CHICAGO)).toBe(true)
  })

  it('is skipped on a day every quest is already done', () => {
    expect(reminderDue({ ...reminder, doneDay: '2026-12-04' }, SEVEN_PM_CHICAGO)).toBe(false)
  })

  it('ignores a broken time or time zone instead of crashing the sender', () => {
    expect(reminderDue({ ...reminder, time: '7pm' }, SEVEN_PM_CHICAGO)).toBe(false)
    expect(reminderDue({ ...reminder, timeZone: 'Not/AZone' }, SEVEN_PM_CHICAGO)).toBe(false)
    expect(isReminderTime('19:30')).toBe(true)
    expect(isReminderTime('24:00')).toBe(false)
  })

  it('cheers on the streak, or asks for a first quest', () => {
    expect(reminderMessage(reminder).body).toBe('Keep your 6-day streak alive, Harish!')
    expect(reminderMessage({ ...reminder, streak: 0 }).body).toBe('Finish a quest today and start a streak, Harish.')
  })
})
