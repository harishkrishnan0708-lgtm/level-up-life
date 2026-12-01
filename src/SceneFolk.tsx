import { useEffect, useMemo, useState } from 'react'
import { fineCat, fineDog, fineFarHorse, finePerson, fineRat, fineRider, fineScorpion, SENTRY_OUTFIT, type FineOutfit, type FinePose } from './fineFolk'

/**
 * The people and animals going about their business in the back of a story scene. Each one strings together a little
 * routine of different things to do, picked fresh every time: a fair-goer walks across the square, dances a few beats,
 * waves to someone, and wanders back; a sentry walks the wall, raises his lantern, looks both ways, and leans on his
 * spear; a dog trots, sniffs, sits to scratch, and trots off again. No two move in step, and none repeats one move.
 */

export type FolkKind = 'villager' | 'sentry' | 'raker' | 'dog' | 'cat' | 'rat' | 'scorpion' | 'horse' | 'rider'

/** How a figure is posed this moment, which decides how it's drawn. */
type Pose =
  | 'stand'
  | 'walk'
  | 'dance'
  | 'wave'
  | 'clap'
  | 'stretch'
  | 'sit'
  | 'lantern'
  | 'lean'
  | 'rake'
  | 'sniff'
  | 'scratch'
  | 'wag'
  | 'groom'
  | 'lie'
  | 'sting'
  | 'graze'

/** One thing to do in a routine: walk somewhere, hold a pose for a while, or turn round to look the other way. */
type Step =
  | { kind: 'walk'; to: number; pace: number }
  | { kind: 'pose'; pose: Pose; ms: number }
  | { kind: 'turn' }

/** A pixel rectangle relative to the figure's feet, facing right: x, y, width, height, colour. */
type Pixel = readonly [number, number, number, number, string]

/** How often the figures move: twenty times a second, smooth but still pixel by pixel, like hand-drawn animation. */
const TICK = 50

/** How long a held pose shows each of its two moments, like a dancer's arms going up and down. */
const POSE_FRAME_MS = 300

/** How long one dance or clap cycle takes. */
const CYCLE_MS = 800

/** Positions snap to half a stage pixel, the size of the finest pixels in the scenes. */
const snap = (x: number) => Math.round(x * 2) / 2

/** How far a figure travels per stage of its four-stage walk, so its feet land where it's going instead of sliding. */
const STRIDE = 1.5

const prefersStillness = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** A small seeded random number generator, so each figure has its own steady temperament. */
function randomFrom(seed: number): () => number {
  let state = seed * 9301 + 49297
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648
    return state / 2147483648
  }
}

/** Pixels per second each kind walks at. */
const PACE: Record<FolkKind, number> = { villager: 6, sentry: 4, raker: 3, dog: 11, cat: 6, rat: 20, scorpion: 5, horse: 2, rider: 9 }

/**
 * The next few things a figure does, chosen at random from what that kind of figure gets up to. Walks usually head
 * for the other side of its range, so it crosses back and forth instead of shuffling on the spot.
 */
function nextRoutine(kind: FolkKind, x: number, left: number, right: number, random: () => number): Step[] {
  const pick = <T,>(options: readonly T[]) => options[Math.floor(random() * options.length)]
  const middle = (left + right) / 2
  const across = x < middle ? middle + random() * (right - middle) : left + random() * (middle - left)
  const walk = (pace = PACE[kind]): Step => ({ kind: 'walk', to: across, pace })
  const hold = (pose: Pose, low: number, high: number): Step => ({ kind: 'pose', pose, ms: low + random() * (high - low) })
  const beats = (pose: Pose, cycles: number): Step => ({ kind: 'pose', pose, ms: cycles * CYCLE_MS })
  switch (kind) {
    case 'villager':
      return pick<Step[]>([
        [walk(), beats('dance', 3), hold('stand', 600, 1500)],
        [walk(), hold('wave', 1500, 2500), { kind: 'turn' }, beats('clap', 2)],
        [beats('dance', 2 + Math.floor(random() * 3)), walk(), hold('stretch', 900, 1600)],
        [walk(), { kind: 'turn' }, hold('stand', 800, 2000), { kind: 'turn' }, beats('dance', 3)],
        [hold('sit', 2500, 5000), walk(), hold('wave', 1200, 2000)],
      ])
    case 'sentry':
      return pick<Step[]>([
        [walk(), hold('stand', 800, 1600), { kind: 'turn' }, hold('stand', 800, 1600), { kind: 'turn' }],
        [walk(), hold('lantern', 1500, 3000), hold('stand', 600, 1200)],
        [hold('lean', 2500, 5000), hold('stretch', 800, 1400), walk()],
        [walk(), { kind: 'turn' }, hold('lantern', 1200, 2400), { kind: 'turn' }],
      ])
    case 'raker':
      return pick<Step[]>([
        [hold('rake', 3000, 6000), walk()],
        [walk(), hold('rake', 2000, 4000), hold('stretch', 900, 1500)],
        [hold('stand', 1000, 2000), hold('rake', 2500, 4500)],
      ])
    case 'dog':
      return pick<Step[]>([
        [walk(), hold('sniff', 1200, 2500), walk(PACE.dog * 1.6)],
        [hold('sit', 1500, 3000), hold('scratch', 900, 1500), walk()],
        [walk(), { kind: 'turn' }, hold('wag', 1200, 2200), { kind: 'turn' }, walk()],
        [hold('sniff', 800, 1600), walk(), hold('sit', 1200, 2400)],
      ])
    case 'cat':
      return pick<Step[]>([
        [walk(), hold('sit', 2000, 4000), hold('groom', 1500, 3000)],
        [hold('stretch', 900, 1500), walk(), hold('lie', 3000, 6000)],
        [hold('groom', 1200, 2400), walk(), { kind: 'turn' }, hold('sit', 1500, 3000)],
      ])
    case 'rat':
      return pick<Step[]>([
        [walk(), hold('stand', 300, 900), hold('sniff', 400, 1000)],
        [hold('sniff', 600, 1400), walk(), { kind: 'turn' }, hold('stand', 300, 800)],
      ])
    case 'scorpion':
      return pick<Step[]>([
        [walk(), hold('sting', 800, 1500), hold('stand', 600, 1400)],
        [hold('stand', 1000, 2000), walk(), { kind: 'turn' }],
      ])
    case 'horse':
      return pick<Step[]>([
        [hold('graze', 3000, 7000), walk()],
        [walk(), hold('stand', 1500, 3000), hold('graze', 2000, 5000)],
      ])
    case 'rider':
      return pick<Step[]>([
        [walk(), hold('stand', 800, 2000)],
        [walk(PACE.rider * 1.5), { kind: 'turn' }, hold('stand', 1000, 2500), { kind: 'turn' }],
      ])
  }
}

interface FolkState {
  x: number
  facing: 1 | -1
  /** Which stage of the walk, 0 to 3, or for other poses which of two moments, 0 or 1. */
  frame: number
  pose: Pose
}

/** Works through a figure's routines one step at a time, choosing a new routine whenever one runs out. */
function useFolk(kind: FolkKind, start: number, left: number, right: number, seed: number): FolkState {
  const [state, setState] = useState<FolkState>({ x: start, facing: 1, frame: 0, pose: 'stand' })
  useEffect(() => {
    if (prefersStillness()) {
      return
    }
    const random = randomFrom(seed)
    let x = start
    let facing: 1 | -1 = random() < 0.5 ? 1 : -1
    let frame = 0
    let travelled = 0
    let beat = 0
    let steps: Step[] = [{ kind: 'pose', pose: 'stand', ms: random() * 2000 }]
    let elapsed = 0
    const timer = window.setInterval(() => {
      beat++
      if (steps.length === 0) {
        steps = nextRoutine(kind, x, left, right, random)
        elapsed = 0
      }
      const step = steps[0]
      if (step.kind === 'turn') {
        facing = facing === 1 ? -1 : 1
        steps = steps.slice(1)
        setState({ x: snap(x), facing, frame: 0, pose: 'stand' })
        return
      }
      if (step.kind === 'walk') {
        if (Math.abs(step.to - x) < 1) {
          steps = steps.slice(1)
          return
        }
        facing = step.to > x ? 1 : -1
        const distance = Math.min(Math.abs(step.to - x), (step.pace * TICK) / 1000)
        x += facing * distance
        travelled += distance
        setState({ x: snap(x), facing, frame: Math.floor(travelled / STRIDE) % 4, pose: 'walk' })
        return
      }
      elapsed += TICK
      if (elapsed >= step.ms) {
        steps = steps.slice(1)
        elapsed = 0
      }
      if (beat % (POSE_FRAME_MS / TICK) === 0) {
        frame = frame ? 0 : 1
      }
      setState({ x: snap(x), facing, frame, pose: step.pose })
    }, TICK)
    return () => window.clearInterval(timer)
  }, [kind, start, left, right, seed])
  return state
}

/**
 * A person mid-stride, facing right, in one of four stages: a foot coming down in front with the other pushing off
 * behind, then the legs passing with the back knee lifted and the body rising a pixel, then the same with the legs
 * swapped. Each arm swings against its leg. Points are listed from the hip down.
 */
function walkingPerson(color: string, rim: string, frame: number): Pixel[] {
  // Seen side-on, facing right: a slim body, the head turned the way they walk, and the far arm and leg a shade darker
  // so the near ones read in front.
  const far = shadeDown(color)
  const passing = frame % 2 === 1
  const rise = passing ? -1 : 0
  const dots = (points: readonly (readonly [number, number])[], fill: string) => points.map(([x, y]): Pixel => [x, y, 1, 1, fill])
  const body: Pixel[] = [
    [-1, -14 + rise, 3, 3, color],
    [1, -13 + rise, 1, 1, rim],
    [0, -11 + rise, 1, 1, color],
    [-1, -10 + rise, 3, 5, color],
  ]
  // The far leg and arm are drawn first, behind the body; the near ones after, in front of it.
  const nearForward = frame < 2
  if (passing) {
    return [
      ...dots([[0, -5], [1, -4], [0, -3], [-1, -2]], far),
      ...dots([[-1, -9 + rise], [-1, -8 + rise], [-1, -7 + rise]], far),
      ...body,
      ...dots([[0, -5], [0, -4], [0, -3], [0, -2], [0, -1], [1, -1]], color),
      ...dots([[1, -9 + rise], [1, -8 + rise], [1, -7 + rise]], color),
    ]
  }
  const reaching: readonly (readonly [number, number])[] = [[1, -5], [1, -4], [2, -3], [2, -2], [3, -1], [4, -1]]
  const pushing: readonly (readonly [number, number])[] = [[-1, -5], [-1, -4], [-2, -3], [-2, -2], [-3, -1]]
  const armForward: readonly (readonly [number, number])[] = [[1, -9], [2, -8], [2, -7]]
  const armBack: readonly (readonly [number, number])[] = [[-1, -9], [-2, -8], [-2, -7]]
  return [
    ...dots(nearForward ? pushing : reaching, far),
    ...dots(nearForward ? armForward : armBack, far),
    ...body,
    ...dots(nearForward ? reaching : pushing, color),
    ...dots(nearForward ? armBack : armForward, color),
  ]
}

/** A colour a shade darker, for the far arm and leg. */
function shadeDown(color: string): string {
  return `#${[1, 3, 5].map((start) => Math.round(parseInt(color.slice(start, start + 2), 16) * 0.6).toString(16).padStart(2, '0')).join('')}`
}

/** A person about 14 pixels tall, posed: arms and legs swing as they walk, and go up to dance, wave, or stretch. */
function person(color: string, rim: string, pose: Pose, frame: number): Pixel[] {
  if (pose === 'sit') {
    return [
      [-1, -10, 3, 3, color],
      [0, -10, 1, 1, rim],
      [-2, -7, 5, 4, color],
      [-2, -3, 6, 2, color],
      [3, -1, 2, 1, color],
    ]
  }
  if (pose === 'walk') {
    return walkingPerson(color, rim, frame)
  }
  const bob = pose === 'dance' && frame ? -1 : 0
  const stride = pose === 'dance' ? (frame ? 1 : 0) : 0
  const head: Pixel[] = [
    [-1, -14 + bob, 3, 3, color],
    [0, -14 + bob, 1, 1, rim],
    [0, -11 + bob, 1, 1, color],
    [-2, -10 + bob, 5, 5, color],
  ]
  const legs: Pixel[] = [
    [-2 + stride, -5, 2, 5, color],
    [1 - stride, -5, 2, 5, color],
  ]
  const armUp = (x: number, high: number): Pixel => [x, -14 - high + bob, 1, 5, color]
  const armDown = (x: number): Pixel => [x, -10 + bob, 1, 4, color]
  let arms: Pixel[]
  switch (pose) {
    case 'dance':
      arms = frame ? [armUp(-3, 1), armDown(3)] : [armDown(-3), armUp(3, 1)]
      break
    case 'wave':
      arms = [armDown(-3), frame ? armUp(3, 1) : armUp(4, 0)]
      break
    case 'clap':
      arms = frame ? [[-1, -9, 3, 1, color], [-1, -8, 3, 1, color]] : [[-3, -9, 2, 1, color], [2, -9, 2, 1, color]]
      break
    case 'stretch':
      arms = [armUp(-3, 2), armUp(3, 2)]
      break
    case 'lantern':
      arms = [armDown(-3), armUp(3, 1)]
      break
    case 'lean':
      arms = [armDown(-3), [3, -9, 2, 1, color]]
      break
    case 'rake':
      arms = [[2, -9 + frame, 2, 1, color], [2, -7 + frame, 2, 1, color]]
      break
    default:
      arms = [armDown(-3), armDown(3)]
  }
  return [...head, ...arms, ...legs]
}

/**
 * Four legs trotting: diagonal pairs reach out together, then pass under the body, in four stages. `back` and `front`
 * are where the hind and fore legs hang when standing still.
 */
function trot(color: string, frame: number, walking: boolean, back: number, front: number, height: number): Pixel[] {
  const reach = walking ? [1, 0, -1, 0][frame] : 0
  const lift = walking && frame % 2 === 1 ? 1 : 0
  return [
    [back + reach, -height, 1, height, color],
    [back + 1 - reach, -height, 1, height - lift, color],
    [front - reach, -height, 1, height, color],
    [front + 1 + reach, -height, 1, height - lift, color],
  ]
}

function sprite(kind: FolkKind, color: string, { frame, pose }: FolkState): Pixel[] {
  const walking = pose === 'walk'
  const step = walking ? frame % 2 : 0
  switch (kind) {
    case 'villager':
      return person(color, '#8a6a5a', pose, frame)
    case 'sentry': {
      const raised = pose === 'lantern'
      const leaning = pose === 'lean'
      return [
        ...person(color, '#4a4050', pose, frame),
        [leaning ? 3 : 4, -18, 1, 18, '#3a2c1e'],
        [leaning ? 3 : 4, -19, 1, 1, '#9a9aa6'],
        raised ? [4, -17, 2, 2, '#ffcf7a'] : [-5, -7, 2, 2, '#ffcf7a'],
      ]
    }
    case 'raker': {
      const reach = pose === 'rake' && frame ? 1 : 0
      return [...person(color, '#8a7a5a', pose, frame), [-2, -15, 5, 1, '#8a7a5a'], [3 + reach, -9, 1, 8, '#7a5a3a'], [3 + reach * 2, -1, 4, 1, '#7a5a3a']]
    }
    case 'dog': {
      if (pose === 'sit' || pose === 'scratch' || pose === 'wag') {
        return [
          [-3, -9, 5, 6, color],
          [1, -12, 4, 4, color],
          [4, -10, 2, 2, color],
          [1, -13, 1, 2, color],
          pose === 'wag' ? [-6, frame ? -6 : -5, 3, 1, color] : [-5, -3, 2, 1, color],
          [0, -3, 2, 3, color],
          pose === 'scratch' ? [-2 - frame, -6, 2, 2, color] : [-3, -3, 2, 3, color],
        ]
      }
      const sniffing = pose === 'sniff'
      return [
        [-6, -7, 10, 4, color],
        sniffing ? [4, -6, 4, 4, color] : [3, -10, 4, 4, color],
        sniffing ? [7, -4 + frame, 2, 2, color] : [7, -8, 2, 2, color],
        [3, sniffing ? -7 : -11, 1, 2, color],
        [-8, frame % 2 ? -9 : -8, 2, 1, color],
        ...trot(color, frame, walking, -5, 2, 3),
      ]
    }
    case 'cat':
      switch (pose) {
        case 'sit':
        case 'groom':
          return [
            [-2, -7, 4, 5, color],
            pose === 'groom' && frame ? [0, -9, 3, 3, color] : [-1, -10, 3, 3, color],
            [-1, -11, 1, 1, color],
            [1, -11, 1, 1, color],
            [-4, -2, 3, 1, color],
            [-2, -2, 4, 2, color],
            ...(pose === 'groom' ? [[2, -7 - frame, 1, 2, color] as const] : []),
          ]
        case 'lie':
          return [[-5, -3, 9, 3, color], [3, -5, 3, 3, color], [3, -6, 1, 1, color], [5, -6, 1, 1, color], [-7, -1, 3, 1, color]]
        case 'stretch':
          return [[-5, -4, 9, 2, color], [3, -5, 3, 3, color], [-6, -8, 1, 4, color], [-5, -2, 1, 2, color], [3, -2, 2, 2, color]]
        default:
          return [[-4, -5, 7, 3, color], [2, -8, 3, 3, color], [2, -9, 1, 1, color], [4, -9, 1, 1, color], [-5, -8, 1, 4, color], ...trot(color, frame, walking, -3, 1, 2)]
      }
    case 'rat':
      return [[-2, -2, 4, 2, color], pose === 'sniff' ? [2, -3 + frame, 1, 1, color] : [2, -2, 1, 1, color], [-5, -1, 3, 1, '#5a5260'], [-1 + step, 0, 1, 1, color], [1 - step, 0, 1, 1, color]]
    case 'scorpion': {
      const sting = pose === 'sting' ? frame : 0
      return [[-2, -2, 4, 2, color], [-4, -5 - sting, 1, 3, color], [-3, -6 - sting, 2, 1, color], [2, -2 - step, 2, 1, color], [-1, 0, 1, 1, color], [1, 0, 1, 1, color]]
    }
    case 'horse': {
      const grazing = pose === 'graze' && frame
      return [[-3, -4, 6, 2, color], grazing ? [3, -3, 1, 3, color] : [3, -6, 1, 3, color], [-4, -4 + (pose === 'stand' ? frame : 0), 1, 2, color], [-3 + step, -2, 1, 2, color], [2 - step, -2, 1, 2, color]]
    }
    case 'rider':
      return [
        [-6, -9, 12, 4, color],
        [5, -13, 3, 5, color],
        [-6 + step, -5, 2, 5, color],
        [4 - step, -5, 2, 5, color],
        [-8, -9, 2, 3, color],
        [-1, -16, 3, 7, color],
        [0, -18, 2, 2, color],
        [2, -22, 1, 11, '#3a2a1e'],
      ]
  }
}

/** What a fair-goer wears: a dress with an apron, or a belted tunic and breeches, with something on the head. */
export interface PeasantOutfit {
  style: 'dress' | 'tunic'
  skin: string
  hair: string
  /** The blouse or tunic. */
  top: string
  /** The skirt or breeches. */
  bottom: string
  headwear: 'kerchief' | 'cap' | 'flowers'
  /** The kerchief or cap colour. */
  accent: string
}

/**
 * Dresses a plain silhouette for the fair: skin and hair on the head, the top on the body and arms, breeches and boots
 * or a swinging skirt and apron below, and a kerchief, cap, or crown of flowers on top.
 */
function dressFor(pixels: readonly Pixel[], outfit: PeasantOutfit, pose: Pose, frame: number): Pixel[] {
  const far = shadeDown(outfit.top)
  const sideOn = pose === 'walk'
  const dressed = pixels.map(([x, y, width, height, fill]): Pixel => {
    const farLimb = fill === far
    const row = y + height - 1
    if (row <= -12 && y >= -15) {
      return [x, y, width, height, y <= -14 ? outfit.hair : outfit.skin]
    }
    if (y >= -5 && pose !== 'sit') {
      if (outfit.style === 'tunic' && row === -1) {
        return [x, y, width, height, '#3a2a1e']
      }
      return [x, y, width, height, farLimb ? shadeDown(outfit.bottom) : outfit.bottom]
    }
    return [x, y, width, height, farLimb ? far : outfit.top]
  })
  const extras: Pixel[] = []
  if (outfit.style === 'dress' && pose !== 'sit') {
    // A full skirt that sways as she walks or dances, and an apron over the front.
    const sway = (pose === 'walk' || pose === 'dance') && frame % 2 ? 1 : 0
    const rows: readonly (readonly [number, number])[] = sideOn
      ? [[-6, 1], [-5, 2], [-4, 2], [-3, 3], [-2, 3]]
      : [[-6, 2], [-5, 3], [-4, 3], [-3, 4], [-2, 4]]
    for (const [y, half] of rows) {
      extras.push([-half + (y >= -3 ? sway : 0), y, half * 2 + 1, 1, outfit.bottom])
    }
    extras.push(sideOn ? [1, -6, 2, 4, '#f4ecd8'] : [-1, -6, 3, 4, '#f4ecd8'])
  }
  if (outfit.style === 'tunic' && pose !== 'sit') {
    extras.push(sideOn ? [-1, -6, 3, 1, '#5a3a1e'] : [-2, -6, 5, 1, '#5a3a1e'])
  }
  const top = pose === 'sit' ? -10 : pose === 'walk' && frame % 2 ? -15 : pose === 'dance' && frame ? -15 : -14
  if (outfit.headwear === 'kerchief') {
    extras.push([-1, top - 1, 3, 2, outfit.accent], [-2, top, 1, 2, outfit.accent])
  } else if (outfit.headwear === 'cap') {
    extras.push([-1, top - 1, 3, 1, outfit.accent], [1, top, 2, 1, outfit.accent])
  } else {
    extras.push([-1, top - 1, 1, 1, '#ff8aa8'], [0, top - 1, 1, 1, '#f4ecd8'], [1, top - 1, 1, 1, '#ffd84a'], [2, top, 1, 1, '#8ad8ff'], [-2, top, 1, 1, '#c88aff'])
  }
  return [...dressed, ...extras]
}

interface FolkProps {
  kind: FolkKind
  /** A fair-goer's festival clothes; without them a figure is a plain dark silhouette. */
  outfit?: PeasantOutfit
  /** Where the figure starts, and the row its feet stand on. */
  x: number
  y: number
  /** How far left and right it may wander. */
  range?: readonly [number, number]
  color?: string
  /** Gives each figure its own temperament, so two of a kind never move alike. */
  seed?: number
  /** Drawn with half-size pixels, for the scenes painted at double resolution (fair-goers, sentries, cooks, rats, cats, dogs, scorpions, horses, and riders). */
  fine?: boolean
  /** For a finely drawn person nearer the viewer: how many times the usual height to draw them, in the same pixels. */
  scale?: number
  /** Which way they face whenever they stop, for someone working at something, like a cook at a cauldron. */
  workFacing?: 1 | -1
}

const FINE_POSES: ReadonlySet<Pose> = new Set<Pose>(['stand', 'walk', 'dance', 'wave', 'clap', 'stretch', 'sit', 'lantern', 'lean'])

/** The finer drawing of a fair-goer, a cook, or a sentry, or null for anyone drawn only in coarse pixels. */
function fineOutfitFor(kind: FolkKind, outfit: PeasantOutfit | undefined): FineOutfit | null {
  if (kind === 'sentry') {
    return SENTRY_OUTFIT
  }
  return (kind === 'villager' || kind === 'raker') && outfit ? outfit : null
}

/** One person or animal living in the background of a scene. */
function Folk({ kind, x, y, range = [x, x], color = '#1a141a', seed = 1, outfit, fine = false, scale = 1, workFacing }: FolkProps) {
  const state = useFolk(kind, x, range[0], range[1], seed)
  const fineOutfit = fine ? fineOutfitFor(kind, outfit) : null
  const { pose, frame } = state
  const pixels = useMemo(() => {
    if (fine && kind === 'rat') {
      return fineRat(pose === 'walk' || pose === 'sniff' ? pose : 'stand', frame)
    }
    if (fine && kind === 'dog') {
      const dogPose = pose === 'walk' || pose === 'sniff' || pose === 'sit' || pose === 'scratch' || pose === 'wag' ? pose : 'stand'
      return fineDog(dogPose, frame)
    }
    if (fine && kind === 'cat') {
      const catPose = pose === 'walk' || pose === 'sit' || pose === 'groom' || pose === 'lie' || pose === 'stretch' ? pose : 'stand'
      return fineCat(catPose, frame)
    }
    if (fine && kind === 'rider') {
      return fineRider(pose === 'walk', frame)
    }
    if (fine && kind === 'horse') {
      return fineFarHorse(pose === 'walk', pose === 'graze' && frame === 1, frame)
    }
    if (fine && kind === 'scorpion') {
      return fineScorpion(pose === 'walk' || pose === 'sting' ? pose : 'stand', frame)
    }
    if (fineOutfit) {
      // A finely drawn raker works a cook's ladle instead of a rake.
      const finePose: FinePose = pose === 'rake' ? 'stir' : FINE_POSES.has(pose) ? (pose as FinePose) : 'stand'
      return finePerson(fineOutfit, finePose, frame, scale)
    }
    // The sprite depends only on the pose and frame, not on where the figure stands.
    const plain = sprite(kind, outfit ? outfit.top : color, { x: 0, facing: 1, pose, frame })
    return outfit ? dressFor(plain, outfit, pose, frame) : plain
  }, [fine, fineOutfit, kind, outfit, color, pose, frame, scale])
  return (
    <g transform={`translate(${state.x} ${y}) scale(${workFacing && pose !== 'walk' ? workFacing : state.facing} 1)`}>
      {/* Clothes can lay a second pixel over the same spot, so position alone doesn't make a unique key. */}
      {pixels.map(([px, py, width, height, fill], index) => (
        <rect key={`${index}:${px},${py},${width},${height}`} x={px} y={py} width={width} height={height} fill={fill} />
      ))}
    </g>
  )
}

export default Folk
