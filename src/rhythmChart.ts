import type { Band, SongAnalysis } from './rhythmAnalysis'

/**
 * Turns a song's analysis into a chart to play: notes snapped to the beat, spread across four lanes on the floor, with
 * long holds where a sound rings on. How many notes, and how finely they're placed, depends on the difficulty.
 */

export type Lane = 0 | 1 | 2 | 3
export type Difficulty = 'easy' | 'normal' | 'hard'

export interface ChartNote {
  /** When the note reaches the judgement line, in seconds from the start of the song. */
  time: number
  lane: Lane
  /** For a hold note: when it ends. */
  holdUntil?: number
}

interface DifficultyRules {
  /** The closest two notes can be, in beats. */
  grid: number
  /** The share of the song's hits kept, strongest first. */
  keep: number
  /** The most notes in any one second. */
  perSecond: number
}

export const DIFFICULTIES: Record<Difficulty, DifficultyRules> = {
  easy: { grid: 1, keep: 0.35, perSecond: 2 },
  normal: { grid: 0.5, keep: 0.6, perSecond: 4 },
  hard: { grid: 0.25, keep: 0.9, perSecond: 7 },
}

/** Notes don't start until the player has had a moment to get ready. */
export const LEAD_IN_SECONDS = 1.5

/** Where each band's hits tend to go: the kick in the middle, snares and voices on the outer lanes, hats anywhere. */
const BAND_LANES: Record<Band, readonly Lane[]> = { low: [1, 2], mid: [0, 3], high: [2, 1, 3, 0] }

export function makeChart(analysis: SongAnalysis, difficulty: Difficulty): ChartNote[] {
  const rules = DIFFICULTIES[difficulty]
  const beat = 60 / analysis.bpm
  const step = beat * rules.grid
  // Keep the strongest hits. Each note goes exactly where its hit is, which stays right even if the song's tempo drifts;
  // the beat grid only decides which hits are too close together to all become notes.
  const strengths = analysis.onsets.map(({ strength }) => strength).sort((a, b) => b - a)
  const cutoff = strengths[Math.max(0, Math.ceil(strengths.length * rules.keep) - 1)] ?? 0
  const slots = new Map<number, { time: number; strength: number; band: Band }>()
  for (const onset of analysis.onsets) {
    if (onset.strength < cutoff) {
      continue
    }
    const slot = Math.round((onset.time - analysis.firstBeat) / step)
    const time = onset.time
    if (time < LEAD_IN_SECONDS || time > analysis.duration - 0.2) {
      continue
    }
    const existing = slots.get(slot)
    if (!existing || existing.strength < onset.strength) {
      slots.set(slot, { time, strength: onset.strength, band: onset.band })
    }
  }
  const hits = [...slots.values()].sort((a, b) => a.time - b.time)

  // No more than the difficulty allows in any one second: within a crowded second, the weakest hits go.
  const thinned = hits.filter((hit) => {
    const crowd = hits.filter((other) => Math.abs(other.time - hit.time) < 0.5)
    const stronger = crowd.filter((other) => other.strength > hit.strength).length
    return stronger < rules.perSecond
  })

  const notes: ChartNote[] = []
  const lastInLane: Record<Lane, number> = { 0: -Infinity, 1: -Infinity, 2: -Infinity, 3: -Infinity }
  const turns: Record<Band, number> = { low: 0, mid: 0, high: 0 }
  thinned.forEach((hit, index) => {
    const choices = BAND_LANES[hit.band]
    // Take turns through the band's lanes, and avoid hitting one lane twice in quick succession unless it's hard.
    let lane = choices[turns[hit.band]++ % choices.length]
    const quickRepeat = hit.time - lastInLane[lane] < beat * (difficulty === 'hard' ? 0.25 : 0.75)
    if (quickRepeat) {
      lane = ([0, 1, 2, 3] as const).reduce((best, candidate) => (lastInLane[candidate] < lastInLane[best] ? candidate : best), lane)
    }
    const next = thinned[index + 1]?.time ?? analysis.duration
    const holdUntil = holdEnd(analysis, hit.time, next, beat)
    // A hold keeps its lane busy until it ends.
    lastInLane[lane] = holdUntil ?? hit.time
    notes.push(holdUntil ? { time: hit.time, lane, holdUntil } : { time: hit.time, lane })
  })
  return notes
}

/**
 * When a hold note should end, if the sound at `time` rings on: it stays loud for at least a beat, with room before
 * the next note. Holds end on a beat, a little before the next note so there's time to let go.
 */
function holdEnd(analysis: SongAnalysis, time: number, nextNote: number, beat: number): number | undefined {
  if (nextNote - time < beat * 1.5) {
    return undefined
  }
  const frameAt = (seconds: number) => analysis.loudness[Math.floor((seconds - analysis.frameStart) / analysis.frameSeconds)] ?? 0
  const start = frameAt(time + 0.03)
  if (start <= 0) {
    return undefined
  }
  let end = time
  while (end + beat / 2 < Math.min(nextNote - beat / 2, time + beat * 4) && frameAt(end + beat / 2) > start * 0.7) {
    end += beat / 2
  }
  return end - time >= beat ? end : undefined
}
