/**
 * How a rhythm game run is judged and scored. A tap within 50 ms of the beat is Pure, within 100 ms is Far, and a
 * note missed altogether is Lost. Like Arcaea, a perfect run scores 10,000,000.
 */

export type Judgement = 'pure' | 'far' | 'lost'

export const PURE_WINDOW = 0.05
export const FAR_WINDOW = 0.1
export const MAX_SCORE = 10_000_000
/** A run with at least this much accuracy clears the song. */
export const CLEAR_ACCURACY = 0.7

/** The judgement for a tap this far from its note, in seconds, or null if it's too far off to count as aimed at it. */
export function judgeTap(offset: number): Judgement | null {
  const distance = Math.abs(offset)
  if (distance <= PURE_WINDOW) {
    return 'pure'
  }
  return distance <= FAR_WINDOW ? 'far' : null
}

export type Tally = Record<Judgement, number>

export function emptyTally(): Tally {
  return { pure: 0, far: 0, lost: 0 }
}

/** How accurate a run was, from 0 to 1: a Far counts half. */
export function accuracy(tally: Tally): number {
  const total = tally.pure + tally.far + tally.lost
  return total === 0 ? 0 : (tally.pure + tally.far / 2) / total
}

export function score(tally: Tally): number {
  return Math.round(accuracy(tally) * MAX_SCORE)
}

/** A letter for the run, from the score. */
export function grade(points: number): string {
  if (points >= 9_800_000) {
    return 'EX'
  }
  if (points >= 9_500_000) {
    return 'AA'
  }
  if (points >= 9_200_000) {
    return 'A'
  }
  if (points >= 8_900_000) {
    return 'B'
  }
  return points >= 8_600_000 ? 'C' : 'D'
}

export function cleared(tally: Tally): boolean {
  return accuracy(tally) >= CLEAR_ACCURACY
}
