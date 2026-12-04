import { useEffect, useState } from 'react'
import { DEFAULT_REMINDER_TIME, reminderSupport, savedReminderTime, turnOffReminder, turnOnReminder, type DayProgress } from './reminders'

type Online = typeof import('./online')

/** Turns the daily reminder on or off, and picks its time. Needs a Google sign-in, so the sender can find this phone. */
function ReminderControls({ progress }: { progress: DayProgress }) {
  const support = reminderSupport()
  const [time, setTime] = useState(() => savedReminderTime() ?? DEFAULT_REMINDER_TIME)
  const [on, setOn] = useState(() => savedReminderTime() !== null)
  const [online, setOnline] = useState<Online | null>(null)
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    if (support !== 'ready') {
      return
    }
    let stop = () => {}
    let cancelled = false
    import('./online')
      .then((module) => {
        if (!cancelled) {
          setOnline(module)
          stop = module.watchPlayer((player) => setSignedIn(player !== null))
        }
      })
      .catch(() => setMessage('Couldn’t reach the server. Check your connection.'))
    return () => {
      cancelled = true
      stop()
    }
  }, [support])

  async function run(task: () => Promise<string | null>) {
    setBusy(true)
    setMessage(null)
    try {
      setMessage(await task())
    } catch {
      setMessage('That didn’t work. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  const turnOn = () =>
    run(async () => {
      const problem = await turnOnReminder(time, progress)
      if (!problem) {
        setOn(true)
        return `Reminder set for ${time} every day, unless your quests are already done.`
      }
      return problem
    })

  const turnOff = () =>
    run(async () => {
      await turnOffReminder()
      setOn(false)
      return 'Reminder turned off.'
    })

  return (
    <section className="reminder-controls" aria-labelledby="reminder-title">
      <h3 id="reminder-title">Daily reminder</h3>
      {support === 'not-set-up' && <p className="reminder-hint">Reminders aren’t set up for this game yet.</p>}
      {support === 'unsupported' && <p className="reminder-hint">This browser can’t show notifications. Try the app on your phone.</p>}
      {support === 'add-to-home-screen' && (
        <p className="reminder-hint">
          On iPhone, reminders need the app on your home screen: tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>, and open it from
          there.
        </p>
      )}
      {support === 'ready' && signedIn === false && (
        <>
          <p className="reminder-hint">Sign in with Google so the reminder can find this phone.</p>
          <button type="button" className="button-secondary small" disabled={!online || busy} onClick={() => void run(async () => (await online!.signIn(), null))}>
            Sign in with Google
          </button>
        </>
      )}
      {support === 'ready' && signedIn && (
        <>
          <p className="reminder-hint">A nudge at this time each day, skipped once every quest is done.</p>
          <div className="reminder-row">
            <label>
              Time{' '}
              <input type="time" value={time} disabled={busy} onChange={(event) => setTime(event.target.value)} />
            </label>
            <button type="button" className="button-primary small" disabled={busy} onClick={() => void turnOn()}>
              {on ? 'Update' : 'Turn on'}
            </button>
            {on && (
              <button type="button" className="button-secondary small" disabled={busy} onClick={() => void turnOff()}>
                Turn off
              </button>
            )}
          </div>
        </>
      )}
      {message && (
        <p className="reminder-message" role="status">
          {message}
        </p>
      )}
    </section>
  )
}

export default ReminderControls
