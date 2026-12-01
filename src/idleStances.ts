import type { Pose } from './heroPixels'
import type { Actor } from './story'

/** The ways of standing a character shifts between while they wait, so nobody stands frozen on stage. */
export type IdleStance = 'stand-relaxed' | 'stand-hips' | 'stand-easy'

const EVERY_STANCE: readonly IdleStance[] = ['stand-relaxed', 'stand-easy', 'stand-hips']

/** Which stances suit each character, the one they fall into first listed first: Brannoc swaggers, Tamsin stands easy. */
export const IDLE_STANCES: Record<Actor, readonly IdleStance[]> = {
  hero: EVERY_STANCE,
  holt: ['stand-relaxed', 'stand-easy'],
  brannoc: ['stand-hips', 'stand-easy', 'stand-relaxed'],
  wick: ['stand-easy', 'stand-relaxed'],
  mordrake: ['stand-hips', 'stand-relaxed'],
  morwen: ['stand-relaxed', 'stand-easy'],
  gorrak: ['stand-hips', 'stand-relaxed'],
  aldric: ['stand-hips', 'stand-relaxed'],
  mags: ['stand-hips', 'stand-easy'],
  ysolde: ['stand-easy', 'stand-relaxed'],
  ione: ['stand-easy', 'stand-relaxed'],
  tamsin: ['stand-easy', 'stand-relaxed'],
  wren: ['stand-easy', 'stand-relaxed'],
}

/** Whether a pose is plain standing, which a character on stage turns into one of their idle stances. */
export function isStanding(pose: Pose): boolean {
  return pose === 'stand' || EVERY_STANCE.includes(pose as IdleStance)
}

/** The stance a character shifts into next: one of theirs, never the one they're already in. */
export function nextStance(actor: Actor, current: IdleStance, random: () => number = Math.random): IdleStance {
  const others = IDLE_STANCES[actor].filter((stance) => stance !== current)
  return others.length ? others[Math.floor(random() * others.length)] : current
}

/**
 * Each character's own small habit, done now and then for a moment while they wait: the hero rests a hand on their
 * hilt, Morwen lifts her jar of moths to look at it, Gorrak rolls his shoulders. Wick, still drawn in his older
 * portrait, has none.
 */
export const FIDGETS: Record<Actor, Pose | null> = {
  hero: 'hand-on-hilt',
  holt: 'think',
  brannoc: 'arms-crossed',
  wick: null,
  mordrake: 'hand-on-heart',
  morwen: 'offer',
  gorrak: 'shrug',
  aldric: 'hand-on-hilt',
  mags: 'think',
  ysolde: 'hand-on-heart',
  ione: 'offer',
  tamsin: 'hand-on-heart',
  wren: 'think',
}

/** How often, of the times a character would shift their stance, they fidget instead. */
export const FIDGET_CHANCE = 0.35

