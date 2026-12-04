/**
 * Listens to a song and finds what a chart is built from: its tempo, where each beat falls, and its hits (onsets) in
 * three bands, so a kick drum, a snare and a hi-hat can be told apart. Pure maths on raw samples, so it runs on the
 * phone with no server, and the song never leaves the device.
 */

/** How far apart analysis frames are, in seconds: fine enough that hits are timed well inside a Pure (50 ms). */
const HOP_SECONDS = 0.01
/** Samples in each analysis window. */
const WINDOW = 1024

export type Band = 'low' | 'mid' | 'high'

/** One hit in the song: when it happens, how strong it is, and which band it rang in loudest. */
export interface Onset {
  time: number
  strength: number
  band: Band
}

export interface SongAnalysis {
  duration: number
  bpm: number
  /** The time of the first beat, from which every beat is `60 / bpm` seconds apart. */
  firstBeat: number
  onsets: Onset[]
  /** How loud each frame is, smoothed: used to tell sustained notes (long holds) from short hits. */
  loudness: number[]
  /** Seconds per loudness frame. */
  frameSeconds: number
  /** The moment the first loudness frame stands for; each later frame is `frameSeconds` after it. */
  frameStart: number
}

/** An in-place radix-2 FFT of real input; returns the magnitude of each frequency bin up to half the window. */
function magnitudes(frame: Float32Array): Float32Array {
  const n = frame.length
  const re = Float32Array.from(frame)
  const im = new Float32Array(n)
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) {
      j ^= bit
    }
    j ^= bit
    if (i < j) {
      ;[re[i], re[j]] = [re[j], re[i]]
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const angle = (-2 * Math.PI) / size
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < size / 2; k++) {
        const [cos, sin] = [Math.cos(angle * k), Math.sin(angle * k)]
        const a = start + k
        const b = a + size / 2
        const tr = re[b] * cos - im[b] * sin
        const ti = re[b] * sin + im[b] * cos
        re[b] = re[a] - tr
        im[b] = im[a] - ti
        re[a] += tr
        im[a] += ti
      }
    }
  }
  const out = new Float32Array(n / 2)
  for (let k = 0; k < n / 2; k++) {
    out[k] = Math.hypot(re[k], im[k])
  }
  return out
}

/** The frequency ranges of each band, in Hz: kick and bass; snare, voice and most instruments; hi-hats and cymbals. */
const BANDS: Record<Band, readonly [number, number]> = { low: [30, 180], mid: [180, 2500], high: [2500, 12000] }

/** Finds peaks that stand out above their neighbourhood: a local maximum above the local average by a margin. */
function pickPeaks(signal: readonly number[], radius: number, sensitivity: number): number[] {
  const peaks: number[] = []
  const overall = signal.reduce((total, value) => total + value, 0) / Math.max(1, signal.length)
  for (let index = 1; index < signal.length - 1; index++) {
    const from = Math.max(0, index - radius)
    const to = Math.min(signal.length, index + radius + 1)
    let sum = 0
    let isMax = true
    for (let other = from; other < to; other++) {
      sum += signal[other]
      if (signal[other] > signal[index]) {
        isMax = false
      }
    }
    const localMean = sum / (to - from)
    if (isMax && signal[index] > localMean * sensitivity + overall * 0.3) {
      peaks.push(index)
    }
  }
  return peaks
}

/** The tempo most consistent with how the hits repeat, between 70 and 180 beats a minute, and where its beats fall. */
function findTempo(envelope: readonly number[], frameSeconds: number): { bpm: number; firstBeat: number } {
  const fit = (bpm: number) => {
    const lag = 60 / bpm / frameSeconds
    let score = 0
    for (let index = 0; index + lag * 2 < envelope.length; index++) {
      // Correlate with one and two beats later, so a tempo whose half or double also fits is preferred.
      score += envelope[index] * (interpolate(envelope, index + lag) + 0.5 * interpolate(envelope, index + lag * 2))
    }
    // Lean gently toward the tempos most songs use, so the half or double of the true tempo loses a near tie.
    return score * (1 - Math.abs(Math.log2(bpm / 120)) * 0.15)
  }
  // A coarse search over every likely tempo, then a fine one around the best.
  let best = { bpm: 120, score: -Infinity }
  for (let bpm = 70; bpm <= 180; bpm += 0.5) {
    const score = fit(bpm)
    if (score > best.score) {
      best = { bpm, score }
    }
  }
  for (let bpm = best.bpm - 0.5; bpm <= best.bpm + 0.5; bpm += 0.05) {
    const score = fit(bpm)
    if (score > best.score) {
      best = { bpm, score }
    }
  }
  // The phase: which offset within one beat lines the beat grid up with the most energy.
  const period = 60 / best.bpm / frameSeconds
  let bestPhase = { offset: 0, score: -Infinity }
  for (let offset = 0; offset < period; offset += 0.5) {
    let score = 0
    for (let beat = offset; beat < envelope.length; beat += period) {
      score += interpolate(envelope, beat)
    }
    if (score > bestPhase.score) {
      bestPhase = { offset, score }
    }
  }
  return { bpm: Math.round(best.bpm * 10) / 10, firstBeat: bestPhase.offset * frameSeconds }
}

function interpolate(signal: readonly number[], position: number): number {
  const index = Math.floor(position)
  const fraction = position - index
  return (signal[index] ?? 0) * (1 - fraction) + (signal[index + 1] ?? 0) * fraction
}

/** Analyses a song's samples (mono, any sample rate). */
export function analyseSong(samples: Float32Array, sampleRate: number): SongAnalysis {
  const hop = Math.max(1, Math.round(sampleRate * HOP_SECONDS))
  const frameSeconds = hop / sampleRate
  // A frame hears a hit best when it's in the middle of its window, so that's the moment each frame stands for.
  const frameCentre = WINDOW / 2 / sampleRate
  const frames = Math.max(0, Math.floor((samples.length - WINDOW) / hop))
  const binHz = sampleRate / WINDOW
  const bandBins = Object.fromEntries(
    (Object.keys(BANDS) as Band[]).map((band) => [band, [Math.max(1, Math.round(BANDS[band][0] / binHz)), Math.round(BANDS[band][1] / binHz)]]),
  ) as Record<Band, [number, number]>
  // A Hann window, so each frame fades in and out instead of cutting off sharply.
  const hann = Float32Array.from({ length: WINDOW }, (_, index) => 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / (WINDOW - 1)))

  const flux: Record<Band, number[]> = { low: [], mid: [], high: [] }
  /** Each band's rise per frequency bin, to judge which band a hit rang in: a wide band shouldn't win just for being wide. */
  const perBin: Record<Band, number[]> = { low: [], mid: [], high: [] }
  const loudness: number[] = []
  let previous: Float32Array | null = null
  const frame = new Float32Array(WINDOW)
  for (let index = 0; index < frames; index++) {
    let energy = 0
    for (let sample = 0; sample < WINDOW; sample++) {
      const value = samples[index * hop + sample]
      frame[sample] = value * hann[sample]
      energy += value * value
    }
    loudness.push(Math.sqrt(energy / WINDOW))
    const spectrum = magnitudes(frame)
    for (const band of Object.keys(BANDS) as Band[]) {
      const [from, to] = bandBins[band]
      let rise = 0
      for (let bin = from; bin <= to && bin < spectrum.length; bin++) {
        // Spectral flux: only increases in energy count, which is what a new hit sounds like.
        const change = Math.log1p(spectrum[bin]) - (previous ? Math.log1p(previous[bin]) : 0)
        rise += Math.max(0, change)
      }
      flux[band].push(rise)
      perBin[band].push(rise / Math.max(1, Math.min(to, spectrum.length - 1) - from + 1))
    }
    previous = spectrum
  }

  // Each band's flux, scaled so the bands count equally, then combined into one envelope for finding the tempo.
  const scaled = Object.fromEntries(
    (Object.keys(flux) as Band[]).map((band) => {
      const peak = Math.max(1e-9, ...flux[band])
      return [band, flux[band].map((value) => value / peak)]
    }),
  ) as Record<Band, number[]>
  const envelope = scaled.low.map((value, index) => value + scaled.mid[index] + scaled.high[index])
  const tempo = findTempo(envelope, frameSeconds)
  const bpm = tempo.bpm
  const firstBeat = tempo.firstBeat + frameCentre

  const onsets: Onset[] = pickPeaks(envelope, 6, 1.4).map((index) => {
    const band = (Object.keys(perBin) as Band[]).reduce((loudest, candidate) => (perBin[candidate][index] > perBin[loudest][index] ? candidate : loudest), 'low')
    return { time: index * frameSeconds + frameCentre, strength: envelope[index], band }
  })

  return { duration: samples.length / sampleRate, bpm, firstBeat, onsets, loudness, frameSeconds, frameStart: frameCentre }
}
