import { describe, expect, it } from 'vitest'
import { analyseSong } from './rhythmAnalysis'
import { LEAD_IN_SECONDS, makeChart } from './rhythmChart'
import { MAX_SCORE, cleared, emptyTally, grade, judgeTap, score } from './rhythmJudge'

const RATE = 22050

/** A test track: a kick drum on every beat and a hi-hat between beats, at a steady tempo. */
function drumTrack(bpm: number, seconds: number): Float32Array {
  const samples = new Float32Array(RATE * seconds)
  const beat = 60 / bpm
  const add = (start: number, length: number, wave: (t: number) => number) => {
    for (let index = 0; index < length * RATE; index++) {
      const at = Math.round(start * RATE) + index
      if (at < samples.length) {
        samples[at] += wave(index / RATE)
      }
    }
  }
  for (let time = 0.5; time < seconds; time += beat) {
    add(time, 0.12, (t) => Math.sin(2 * Math.PI * 60 * t) * Math.exp(-t * 30))
    add(time + beat / 2, 0.05, (t) => Math.sin(2 * Math.PI * 7000 * t) * 0.4 * Math.exp(-t * 80))
  }
  return samples
}

describe('making a chart from a song', () => {
  const track = drumTrack(120, 20)
  const analysis = analyseSong(track, RATE)

  it('finds the tempo', () => {
    expect(analysis.bpm).toBeGreaterThanOrEqual(118)
    expect(analysis.bpm).toBeLessThanOrEqual(122)
  })

  it('tells a kick drum from a hi-hat', () => {
    const near = (time: number) => analysis.onsets.find((onset) => Math.abs(onset.time - time) < 0.04)
    expect(near(4.5)?.band).toBe('low')
    expect(near(4.75)?.band).toBe('high')
  })

  it('puts notes on the beat, after a moment to get ready', () => {
    const notes = makeChart(analysis, 'normal')
    expect(notes.length).toBeGreaterThan(20)
    for (const { time } of notes) {
      expect(time).toBeGreaterThanOrEqual(LEAD_IN_SECONDS)
      // Every note sits within a few milliseconds of a half-beat of the real track (which starts at 0.5 s).
      const halfBeats = (time - 0.5) / 0.25
      expect(Math.abs(halfBeats - Math.round(halfBeats)) * 0.25).toBeLessThan(0.03)
    }
  })

  it('asks for more notes the harder it gets', () => {
    expect(makeChart(analysis, 'easy').length).toBeLessThan(makeChart(analysis, 'normal').length)
    expect(makeChart(analysis, 'normal').length).toBeLessThanOrEqual(makeChart(analysis, 'hard').length)
  })

  it('never puts two notes in one lane at the same moment', () => {
    const notes = makeChart(analysis, 'hard')
    const seen = new Set(notes.map(({ time, lane }) => `${time.toFixed(3)}:${lane}`))
    expect(seen.size).toBe(notes.length)
  })

  it('makes a long note into a hold', () => {
    const quietThenLong = drumTrack(120, 12)
    // Silence the drums for a stretch, and play one long note across it.
    quietThenLong.fill(0, RATE * 6, RATE * 10)
    const withHold = new Float32Array(quietThenLong)
    for (let index = RATE * 6; index < RATE * 9; index++) {
      withHold[index] += Math.sin((2 * Math.PI * 440 * index) / RATE) * 0.5
    }
    const notes = makeChart(analyseSong(withHold, RATE), 'normal')
    const hold = notes.find((note) => note.holdUntil && note.time > 5.5 && note.time < 6.5)
    expect(hold?.holdUntil).toBeGreaterThan((hold?.time ?? 0) + 0.5)
  })
})

describe('judging a run', () => {
  it('calls a tap Pure within 50 ms, Far within 100 ms, and ignores it beyond', () => {
    expect(judgeTap(0.03)).toBe('pure')
    expect(judgeTap(-0.05)).toBe('pure')
    expect(judgeTap(0.08)).toBe('far')
    expect(judgeTap(-0.12)).toBeNull()
  })

  it('scores a perfect run 10,000,000, with a Far worth half a Pure', () => {
    expect(score({ pure: 100, far: 0, lost: 0 })).toBe(MAX_SCORE)
    expect(score({ pure: 50, far: 50, lost: 0 })).toBe(7_500_000)
    expect(grade(score({ pure: 100, far: 0, lost: 0 }))).toBe('EX')
  })

  it('clears a song with 70% accuracy or better', () => {
    expect(cleared({ pure: 70, far: 0, lost: 30 })).toBe(true)
    expect(cleared({ pure: 60, far: 10, lost: 30 })).toBe(false)
    expect(cleared(emptyTally())).toBe(false)
  })
})
