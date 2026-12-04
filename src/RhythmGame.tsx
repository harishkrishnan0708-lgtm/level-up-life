import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import './RhythmGame.css'
import { analyseSong, type SongAnalysis } from './rhythmAnalysis'
import { DIFFICULTIES, makeChart, type ChartNote, type Difficulty, type Lane } from './rhythmChart'
import { isMuted } from './sounds'
import { addSong, formatDuration, listSongs, loadSong, removeSong, type LibraryEntry } from './songLibrary'
import { FAR_WINDOW, accuracy, cleared, emptyTally, grade, judgeTap, score, type Judgement, type Tally } from './rhythmJudge'

/** How far ahead notes appear on the floor, in seconds: lower is faster. */
const LOOK_AHEAD = 1.5
/** How deep the floor's perspective is: notes this many times smaller at the far end than at the judgement line. */
const DEPTH = 5
/** A pause before the song starts, so the player is ready. */
const COUNT_IN = 2
/** Keys for playing on a computer: one per lane. */
const LANE_KEYS: Record<string, Lane> = { d: 0, f: 1, j: 2, k: 3 }

interface Song {
  name: string
  buffer: AudioBuffer
  analysis: SongAnalysis
}

type Stage = { kind: 'pick' } | { kind: 'listening' } | { kind: 'ready'; song: Song } | { kind: 'playing'; song: Song; difficulty: Difficulty } | { kind: 'done'; song: Song; difficulty: Difficulty; tally: Tally; maxCombo: number }

/** Mixes a song down to mono and halves its sample rate if it's high, which keeps the analysis quick on a phone. */
function monoSamples(buffer: AudioBuffer): { samples: Float32Array; sampleRate: number } {
  const step = buffer.sampleRate > 30000 ? 2 : 1
  const length = Math.floor(buffer.length / step)
  const samples = new Float32Array(length)
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel)
    for (let index = 0; index < length; index++) {
      samples[index] += data[index * step] / buffer.numberOfChannels
    }
  }
  return { samples, sampleRate: buffer.sampleRate / step }
}

interface RhythmGameProps {
  onClose: () => void
  /** Called when a song is cleared, with the difficulty it was cleared on. */
  onCleared: (difficulty: Difficulty) => void
}

/** The rhythm game: pick a song from the phone, and play the chart made from it. */
function RhythmGame({ onClose, onCleared }: RhythmGameProps) {
  const [stage, setStage] = useState<Stage>({ kind: 'pick' })
  const [problem, setProblem] = useState<string | null>(null)
  const audio = useRef<AudioContext | null>(null)

  const context = () => (audio.current ??= new AudioContext())

  // The songs saved on this device, shown when picking what to play.
  const [library, setLibrary] = useState<LibraryEntry[] | null>(null)
  const refreshLibrary = useCallback(() => {
    listSongs()
      .then(setLibrary)
      .catch(() => setLibrary([]))
  }, [])
  useEffect(refreshLibrary, [refreshLibrary])

  /** Adds a new song: plays it to the analysis once, saves it with its analysis, and gets it ready to play. */
  async function addFromFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) {
      return
    }
    setProblem(null)
    setStage({ kind: 'listening' })
    let song: Song
    try {
      const buffer = await context().decodeAudioData(await file.arrayBuffer())
      // Let the "listening" message show before the analysis, which takes a moment, starts.
      await new Promise((resolve) => setTimeout(resolve, 50))
      const { samples, sampleRate } = monoSamples(buffer)
      song = { name: file.name.replace(/\.[^.]+$/, ''), buffer, analysis: analyseSong(samples, sampleRate) }
    } catch {
      setStage({ kind: 'pick' })
      setProblem('That file couldn’t be played. Try an MP3, M4A or WAV song.')
      return
    }
    try {
      await addSong(song.name, file, song.analysis)
      refreshLibrary()
    } catch {
      setProblem('This song plays, but there wasn’t room to save it on this device for next time.')
    }
    setStage({ kind: 'ready', song })
  }

  /** Plays a song from the library: no picking a file, and no waiting for the analysis again. */
  async function openSaved(id: string) {
    setProblem(null)
    setStage({ kind: 'listening' })
    try {
      const saved = await loadSong(id)
      if (!saved) {
        throw new Error('missing')
      }
      const buffer = await context().decodeAudioData(await saved.file.arrayBuffer())
      setStage({ kind: 'ready', song: { name: saved.name, buffer, analysis: saved.analysis } })
    } catch {
      setStage({ kind: 'pick' })
      setProblem('That song couldn’t be opened. Try removing it and adding it again.')
    }
  }

  async function forget(entry: LibraryEntry) {
    if (!window.confirm(`Remove “${entry.name}” from your songs on this device? The file you added it from isn’t touched.`)) {
      return
    }
    await removeSong(entry.id).catch(() => setProblem('That song couldn’t be removed. Try again.'))
    refreshLibrary()
  }

  const finish = useCallback(
    (song: Song, difficulty: Difficulty, tally: Tally, maxCombo: number) => {
      setStage({ kind: 'done', song, difficulty, tally, maxCombo })
      if (cleared(tally)) {
        onCleared(difficulty)
      }
    },
    [onCleared],
  )

  useEffect(() => () => void audio.current?.close(), [])

  return (
    <div className="rhythm" role="dialog" aria-modal="true" aria-labelledby="rhythm-title">
      <header className="rhythm-header">
        <h2 id="rhythm-title">Rhythm training</h2>
        <button type="button" className="story-close" aria-label="Close the rhythm game" onClick={onClose}>
          ✕
        </button>
      </header>

      {stage.kind === 'pick' && (
        <section className="rhythm-panel">
          {library && library.length > 0 ? (
            <>
              <h3 className="rhythm-library-title">Your songs</h3>
              <ul className="rhythm-library">
                {library.map((entry) => (
                  <li key={entry.id}>
                    <button type="button" className="rhythm-library-song" onClick={() => void openSaved(entry.id)}>
                      <span className="rhythm-library-name">{entry.name}</span>
                      <span className="rhythm-hint">
                        {Math.round(entry.bpm)} BPM · {formatDuration(entry.duration)}
                      </span>
                    </button>
                    <button type="button" className="rhythm-library-remove" aria-label={`Remove ${entry.name}`} onClick={() => void forget(entry)}>
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            library && <p>Add a song from your phone. The game listens to it and makes a chart to play, on the beat.</p>
          )}
          <label className="button-primary rhythm-pick">
            Add a song
            <input type="file" accept="audio/*" onChange={(event) => void addFromFile(event)} />
          </label>
          <p className="rhythm-hint">Songs you add are saved on this device only, so they play offline. Nothing is uploaded.</p>
          {problem && <p className="rhythm-problem">{problem}</p>}
        </section>
      )}

      {stage.kind === 'listening' && (
        <section className="rhythm-panel">
          <p className="rhythm-listening">Listening to your song…</p>
        </section>
      )}

      {stage.kind === 'ready' && (
        <section className="rhythm-panel">
          <p className="rhythm-song">{stage.song.name}</p>
          <p className="rhythm-hint">
            {Math.round(stage.song.analysis.bpm)} BPM · {Math.round(stage.song.analysis.duration)} seconds
          </p>
          <p>Tap each lane as its notes reach the glowing line; hold for long notes. On a computer, use D F J K.</p>
          <div className="rhythm-difficulties">
            {(Object.keys(DIFFICULTIES) as Difficulty[]).map((difficulty) => (
              <button
                key={difficulty}
                type="button"
                className="button-primary"
                onClick={() => {
                  void context().resume()
                  setStage({ kind: 'playing', song: stage.song, difficulty })
                }}
              >
                {difficulty[0].toUpperCase() + difficulty.slice(1)} · {makeChart(stage.song.analysis, difficulty).length} notes
              </button>
            ))}
          </div>
          <button type="button" className="button-secondary" onClick={() => setStage({ kind: 'pick' })}>
            Choose another song
          </button>
        </section>
      )}

      {stage.kind === 'playing' && (
        <Playfield
          key={`${stage.song.name}-${stage.difficulty}`}
          song={stage.song}
          difficulty={stage.difficulty}
          audio={context()}
          onFinish={(tally, maxCombo) => finish(stage.song, stage.difficulty, tally, maxCombo)}
          onQuit={() => setStage({ kind: 'ready', song: stage.song })}
        />
      )}

      {stage.kind === 'done' && (
        <section className="rhythm-panel rhythm-results">
          <p className="rhythm-song">{stage.song.name}</p>
          <p className="rhythm-grade">{grade(score(stage.tally))}</p>
          <p className="rhythm-score">{score(stage.tally).toLocaleString()}</p>
          <p>
            Pure {stage.tally.pure} · Far {stage.tally.far} · Lost {stage.tally.lost} · Max combo {stage.maxCombo}
          </p>
          <p className={cleared(stage.tally) ? 'rhythm-cleared' : 'rhythm-problem'}>
            {cleared(stage.tally)
              ? `Cleared on ${stage.difficulty}! ${Math.round(accuracy(stage.tally) * 100)}% accuracy.`
              : `Not cleared: ${Math.round(accuracy(stage.tally) * 100)}% accuracy. Reach 70% to clear it.`}
          </p>
          <div className="rhythm-difficulties">
            <button type="button" className="button-primary" onClick={() => setStage({ kind: 'playing', song: stage.song, difficulty: stage.difficulty })}>
              Play again
            </button>
            <button type="button" className="button-secondary" onClick={() => setStage({ kind: 'ready', song: stage.song })}>
              Change difficulty
            </button>
            <button type="button" className="button-secondary" onClick={() => setStage({ kind: 'pick' })}>
              Another song
            </button>
          </div>
        </section>
      )}
    </div>
  )
}

interface PlayfieldProps {
  song: Song
  difficulty: Difficulty
  audio: AudioContext
  onFinish: (tally: Tally, maxCombo: number) => void
  onQuit: () => void
}

/** A note as it's being played: whether it's been hit, and whether its hold is still held. */
interface LiveNote extends ChartNote {
  judged: Judgement | null
  holding: boolean
  tailJudged: boolean
}

/** A flash where a note was hit, fading out. */
interface Burst {
  lane: Lane
  judgement: Judgement
  at: number
}

/** A spark thrown up from a hit, in screen pixels: where it started, how fast it flies, and its colour. */
interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  at: number
  color: string
}

const JUDGEMENT_COLORS: Record<Judgement, string> = { pure: '#ffd98a', far: '#8cdcff', lost: '#ff6a6a' }
/** How long a hit's flash, shockwave and sparks last, in seconds. */
const FLASH_SECONDS = 0.3
const SPARK_SECONDS = 0.55

/**
 * A crisp tick on the song's own audio clock, so it lands exactly with the tap: a bright click over a soft thump,
 * higher for a Pure than a Far. Silent when the game's sound is off.
 */
function playHitSound(audio: AudioContext, judgement: Judgement) {
  if (isMuted() || judgement === 'lost') {
    return
  }
  const now = audio.currentTime
  const out = audio.createGain()
  out.connect(audio.destination)
  out.gain.setValueAtTime(0.0001, now)
  out.gain.exponentialRampToValueAtTime(judgement === 'pure' ? 0.22 : 0.15, now + 0.004)
  out.gain.exponentialRampToValueAtTime(0.0001, now + 0.09)
  const click = audio.createOscillator()
  click.type = 'square'
  click.frequency.setValueAtTime(judgement === 'pure' ? 1568 : 1175, now)
  click.frequency.exponentialRampToValueAtTime(judgement === 'pure' ? 2093 : 1397, now + 0.03)
  const thump = audio.createOscillator()
  thump.type = 'sine'
  thump.frequency.setValueAtTime(220, now)
  thump.frequency.exponentialRampToValueAtTime(90, now + 0.08)
  for (const voice of [click, thump]) {
    voice.connect(out)
    voice.start(now)
    voice.stop(now + 0.1)
  }
}

/**
 * The floor the notes slide along, drawn in perspective on a canvas: four lanes running from the far edge to a glowing
 * judgement line near the bottom, where the player taps.
 */
function Playfield({ song, difficulty, audio, onFinish, onQuit }: PlayfieldProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  // The run calls whatever finish handler is current, without restarting when the parent re-renders.
  const finishRun = useRef(onFinish)
  useEffect(() => {
    finishRun.current = onFinish
  })

  useEffect(() => {
    const element = canvas.current
    const draw = element?.getContext('2d')
    if (!element || !draw) {
      return
    }
    const notes: LiveNote[] = makeChart(song.analysis, difficulty).map((note) => ({ ...note, judged: null, holding: false, tailJudged: !note.holdUntil }))
    const tally = emptyTally()
    let combo = 0
    let maxCombo = 0
    const bursts: Burst[] = []
    const sparks: Spark[] = []
    const heldLanes = new Map<number, Lane>()

    const source = audio.createBufferSource()
    source.buffer = song.buffer
    source.connect(audio.destination)
    const startAt = audio.currentTime + COUNT_IN
    source.start(startAt)
    const songTime = () => audio.currentTime - startAt

    const record = (judgement: Judgement, lane: Lane) => {
      tally[judgement]++
      combo = judgement === 'lost' ? 0 : combo + 1
      maxCombo = Math.max(maxCombo, combo)
      const at = songTime()
      bursts.push({ lane, judgement, at })
      if (judgement !== 'lost') {
        playHitSound(audio, judgement)
        // Sparks fly up and out from where the note met the line.
        const [x, y] = project((laneEdge(lane) + laneEdge(lane + 1)) / 2, 0)
        for (let index = 0; index < (judgement === 'pure' ? 16 : 9); index++) {
          const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.9
          const speed = 160 + Math.random() * 260
          sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, at, color: Math.random() < 0.3 ? '#ffffff' : JUDGEMENT_COLORS[judgement] })
        }
      }
    }

    // The floor's shape in screen space, recomputed when the canvas changes size.
    let width = 0
    let height = 0
    const resize = () => {
      const ratio = window.devicePixelRatio || 1
      width = element.clientWidth
      height = element.clientHeight
      element.width = width * ratio
      element.height = height * ratio
      draw.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const judgeY = () => height * 0.86
    const horizonY = () => height * 0.12
    const halfWidth = () => Math.min(width * 0.46, 260)
    /** Where a point on the floor appears: `across` from -1 (left edge) to 1 (right edge), `ahead` from 0 (the line) to 1 (far). */
    const project = (across: number, ahead: number): [number, number] => {
      const scale = 1 / (1 + ahead * (DEPTH - 1))
      return [width / 2 + across * halfWidth() * scale, horizonY() + (judgeY() - horizonY()) * scale]
    }
    const laneEdge = (lane: number) => -1 + lane / 2

    const press = (lane: Lane, pointer: number) => {
      const now = songTime()
      const candidate = notes.find((note) => note.lane === lane && !note.judged && Math.abs(note.time - now) <= FAR_WINDOW)
      if (!candidate) {
        return
      }
      const judgement = judgeTap(now - candidate.time)
      if (judgement) {
        candidate.judged = judgement
        record(judgement, lane)
        if (candidate.holdUntil) {
          candidate.holding = true
          heldLanes.set(pointer, lane)
        }
      }
    }
    const release = (pointer: number) => {
      const lane = heldLanes.get(pointer)
      heldLanes.delete(pointer)
      if (lane === undefined) {
        return
      }
      const now = songTime()
      for (const note of notes) {
        if (note.lane === lane && note.holding && !note.tailJudged && note.holdUntil) {
          note.holding = false
          note.tailJudged = true
          // Letting go a little early is forgiven; letting go well before the end loses the hold.
          record(note.holdUntil - now <= FAR_WINDOW * 2 ? 'pure' : 'lost', lane)
        }
      }
    }
    const laneAt = (clientX: number): Lane => {
      const box = element.getBoundingClientRect()
      const across = (clientX - box.left - width / 2) / halfWidth()
      return Math.min(3, Math.max(0, Math.floor((across + 1) * 2))) as Lane
    }
    const onPointerDown = (event: PointerEvent) => {
      event.preventDefault()
      element.setPointerCapture(event.pointerId)
      press(laneAt(event.clientX), event.pointerId)
    }
    const onPointerUp = (event: PointerEvent) => release(event.pointerId)
    const onKeyDown = (event: KeyboardEvent) => {
      const lane = LANE_KEYS[event.key.toLowerCase()]
      if (lane !== undefined && !event.repeat) {
        press(lane, -1 - lane)
      }
    }
    const onKeyUp = (event: KeyboardEvent) => {
      const lane = LANE_KEYS[event.key.toLowerCase()]
      if (lane !== undefined) {
        release(-1 - lane)
      }
    }
    element.addEventListener('pointerdown', onPointerDown)
    element.addEventListener('pointerup', onPointerUp)
    element.addEventListener('pointercancel', onPointerUp)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)

    const quad = (points: [number, number][], fill: string | CanvasGradient) => {
      draw.beginPath()
      points.forEach(([x, y], index) => (index ? draw.lineTo(x, y) : draw.moveTo(x, y)))
      draw.closePath()
      draw.fillStyle = fill
      draw.fill()
    }

    let frame = 0
    let finished = false
    const tick = () => {
      const now = songTime()
      // Notes that slipped past the line without a tap are lost, and so are holds held past their end (which are kept).
      for (const note of notes) {
        if (!note.judged && now - note.time > FAR_WINDOW) {
          note.judged = 'lost'
          record('lost', note.lane)
          if (note.holdUntil) {
            note.tailJudged = true
            record('lost', note.lane)
          }
        }
        if (note.holding && note.holdUntil && now >= note.holdUntil) {
          note.holding = false
          note.tailJudged = true
          record('pure', note.lane)
        }
      }

      draw.clearRect(0, 0, width, height)
      // The floor: a dark plane fading into the distance, with lanes and glowing edges.
      const floor = draw.createLinearGradient(0, horizonY(), 0, judgeY())
      floor.addColorStop(0, 'rgba(40, 24, 60, 0)')
      floor.addColorStop(1, 'rgba(70, 40, 90, 0.85)')
      quad([project(-1, 1), project(1, 1), project(1, -0.04), project(-1, -0.04)], floor)
      for (let lane = 0; lane <= 4; lane++) {
        const [x0, y0] = project(laneEdge(lane), 1)
        const [x1, y1] = project(laneEdge(lane), -0.04)
        draw.strokeStyle = lane === 0 || lane === 4 ? 'rgba(255, 200, 120, 0.9)' : 'rgba(220, 200, 255, 0.25)'
        draw.lineWidth = lane === 0 || lane === 4 ? 3 : 1
        draw.beginPath()
        draw.moveTo(x0, y0)
        draw.lineTo(x1, y1)
        draw.stroke()
      }
      // Lanes being held glow.
      for (const lane of heldLanes.values()) {
        quad([project(laneEdge(lane), 0.25), project(laneEdge(lane + 1), 0.25), project(laneEdge(lane + 1), 0), project(laneEdge(lane), 0)], 'rgba(255, 220, 150, 0.18)')
      }
      // The judgement line.
      const [lineLeft, lineY] = project(-1, 0)
      const [lineRight] = project(1, 0)
      // It flares brighter and thicker for a moment after every hit.
      const lastHit = [...bursts].reverse().find((burst) => burst.judgement !== 'lost')
      const pulse = lastHit ? Math.max(0, 1 - (now - lastHit.at) / 0.18) : 0
      draw.fillStyle = pulse > 0 ? '#fff4d0' : '#ffd98a'
      draw.shadowColor = '#ffb050'
      draw.shadowBlur = 12 + pulse * 24
      const thickness = 4 + pulse * 4
      draw.fillRect(lineLeft, lineY - thickness / 2, lineRight - lineLeft, thickness)
      draw.shadowBlur = 0

      // Notes, farthest first so nearer ones draw on top.
      const ahead = (time: number) => (time - now) / LOOK_AHEAD
      for (const note of [...notes].reverse()) {
        const head = ahead(note.time)
        const tail = note.holdUntil ? ahead(note.holdUntil) : head
        if (tail < -0.05 || head > 1 || (note.judged && !note.holding && (!note.holdUntil || note.tailJudged))) {
          continue
        }
        const left = laneEdge(note.lane) + 0.04
        const right = laneEdge(note.lane + 1) - 0.04
        if (note.holdUntil) {
          const from = Math.max(note.holding ? 0 : head, -0.02)
          const to = Math.min(tail, 1)
          if (to > from) {
            quad([project(left + 0.06, to), project(right - 0.06, to), project(right - 0.06, from), project(left + 0.06, from)], note.holding ? 'rgba(255, 214, 120, 0.85)' : 'rgba(140, 220, 255, 0.6)')
          }
        }
        if (!note.judged && head <= 1) {
          const depth = 0.018
          quad([project(left, head + depth), project(right, head + depth), project(right, head - depth), project(left, head - depth)], note.holdUntil ? '#8cdcff' : '#f4f0ff')
        }
      }

      // Each hit: its lane lights up, a ring of light spreads across the floor, and sparks fly.
      for (const burst of bursts) {
        const age = now - burst.at
        if (age > FLASH_SECONDS || burst.judgement === 'lost') {
          continue
        }
        const fade = 1 - age / FLASH_SECONDS
        const color = JUDGEMENT_COLORS[burst.judgement]
        const [, nearY] = project(0, 0)
        const [, farY] = project(0, 0.6)
        const glow = draw.createLinearGradient(0, nearY, 0, farY)
        glow.addColorStop(0, color)
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
        draw.globalAlpha = 0.45 * fade
        quad([project(laneEdge(burst.lane), 0.6), project(laneEdge(burst.lane + 1), 0.6), project(laneEdge(burst.lane + 1), 0), project(laneEdge(burst.lane), 0)], glow)
        const [x, y] = project((laneEdge(burst.lane) + laneEdge(burst.lane + 1)) / 2, 0)
        const radius = 10 + (1 - fade) * halfWidth() * 0.55
        draw.globalAlpha = fade
        draw.strokeStyle = color
        draw.lineWidth = 3 * fade + 1
        draw.beginPath()
        // Flattened, so the ring lies on the floor.
        draw.ellipse(x, y, radius, radius * 0.32, 0, 0, Math.PI * 2)
        draw.stroke()
        draw.globalAlpha = 1
      }
      for (let index = sparks.length - 1; index >= 0; index--) {
        const spark = sparks[index]
        const age = now - spark.at
        if (age > SPARK_SECONDS) {
          sparks.splice(index, 1)
          continue
        }
        // Thrown up, then falling back as they fade.
        const x = spark.x + spark.vx * age
        const y = spark.y + spark.vy * age + 600 * age * age
        draw.globalAlpha = 1 - age / SPARK_SECONDS
        draw.fillStyle = spark.color
        draw.fillRect(x - 2, y - 2, 4, 4)
      }
      draw.globalAlpha = 1
      const latest = bursts[bursts.length - 1]
      draw.textAlign = 'center'
      if (latest && now - latest.at < 0.5) {
        draw.font = 'bold 20px "Pixelify Sans", monospace'
        draw.fillStyle = latest.judgement === 'pure' ? '#ffd98a' : latest.judgement === 'far' ? '#8cdcff' : '#ff6a6a'
        draw.fillText(latest.judgement.toUpperCase(), width / 2, height * 0.4)
      }
      if (combo >= 2) {
        draw.font = 'bold 32px "Pixelify Sans", monospace'
        draw.fillStyle = 'rgba(255, 255, 255, 0.85)'
        draw.fillText(String(combo), width / 2, height * 0.32)
      }
      draw.textAlign = 'right'
      draw.font = '14px "Pixelify Sans", monospace'
      draw.fillStyle = '#ffffff'
      draw.fillText(score(tally).toLocaleString().padStart(10, '0'), width - 12, 24)
      if (now < 0) {
        draw.textAlign = 'center'
        draw.font = 'bold 40px "Pixelify Sans", monospace'
        draw.fillText(String(Math.ceil(-now)), width / 2, height * 0.5)
      }

      if (!finished && now > song.analysis.duration + 0.5) {
        finished = true
        finishRun.current({ ...tally }, maxCombo)
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
      source.stop()
      source.disconnect()
      window.removeEventListener('resize', resize)
      element.removeEventListener('pointerdown', onPointerDown)
      element.removeEventListener('pointerup', onPointerUp)
      element.removeEventListener('pointercancel', onPointerUp)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [song, difficulty, audio])

  return (
    <div className="rhythm-play">
      <canvas ref={canvas} className="rhythm-canvas" aria-label="Rhythm game: tap the four lanes as notes reach the line" />
      <button type="button" className="button-secondary small rhythm-quit" onClick={onQuit}>
        Stop
      </button>
    </div>
  )
}

export default RhythmGame
