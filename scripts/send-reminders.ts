/**
 * Sends the daily quest reminders that are due. Runs every 15 minutes on GitHub Actions in the public repository (see
 * scripts/public-workflows/reminders.yml), with two secrets that never appear in the code:
 * FIREBASE_SERVICE_ACCOUNT (to read and update reminders) and VAPID_PRIVATE_KEY (to sign the push messages).
 *
 * Run with Node 24 or later, which reads TypeScript directly: node scripts/send-reminders.ts
 */
import { cert, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import webpush from 'web-push'
import { VAPID_PUBLIC_KEY } from '../src/reminderConfig.ts'
import { localClock, reminderDue, reminderMessage, type Reminder } from '../src/reminderSchedule.ts'

const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY
if (!serviceAccount || !vapidPrivateKey || !VAPID_PUBLIC_KEY) {
  console.error('Reminders are not set up: a secret or the public key is missing.')
  process.exit(1)
}

initializeApp({ credential: cert(JSON.parse(serviceAccount)) })
// The contact address push services ask for: the public game's page, not anyone's email.
webpush.setVapidDetails('https://harishkrishnan0708-lgtm.github.io/level-up-life/', VAPID_PUBLIC_KEY, vapidPrivateKey)

const db = getFirestore()
const now = new Date()
const reminders = await db.collection('reminders').get()
let sent = 0
for (const saved of reminders.docs) {
  const reminder = saved.data() as Reminder & { subscription?: webpush.PushSubscription }
  if (!reminder.subscription || !reminderDue(reminder, now)) {
    continue
  }
  try {
    await webpush.sendNotification(reminder.subscription, JSON.stringify(reminderMessage(reminder)))
    await saved.ref.update({ lastSentDay: localClock(now, reminder.timeZone).day })
    sent++
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode
    if (status === 404 || status === 410) {
      // The phone has dropped this subscription (the app was removed, or notifications turned off): stop trying.
      await saved.ref.delete()
    } else {
      console.error(`A reminder failed to send (status ${status ?? 'unknown'}).`)
    }
  }
}
console.log(`Checked ${reminders.size} reminders, sent ${sent}.`)
