import type { Costume } from './costumes'
import { mix } from './figureDetail'
import { EYE_COLORS, HAIR_COLORS, OUTFIT_COLORS, SKIN_TONES, colorOf, type Appearance } from './hero'
import { FIGURE_HEIGHT, FIGURE_WIDTH, type CharacterFeatures, type Expression, type Face, type Pose, type StageFacing } from './heroPixels'
import { PixelGrid } from './pixel'

// ── Story figures in the three-quarter style ──
// Every figure is one slim base body, about four heads tall, turned three-quarters toward the viewer's left, with the
// character's clothes, hair, and props layered on top. Facing right is the mirror image. They are painted at double
// detail: 64 by 92 real pixels on the stage's usual 32 by 46 grid.

const W = FIGURE_WIDTH * 2
const H = FIGURE_HEIGHT * 2
const FEET = H - 3

/** Shadows lean toward plum and lights toward warm cream, rather than toward black and white. */
const SHADOW = '#4a1c48'
const LIGHT = '#fff2e4'
const LINE = '#26102c'
const WHITE = '#ffffff'
const GOLD = '#e8b33a'
const LEATHER = '#6a4a30'
const STEEL = '#c4ccd8'

type P = [number, number]

const lighter = (color: string, amount = 0.28) => mix(color, LIGHT, amount)
const darker = (color: string, amount = 0.42) => mix(color, SHADOW, amount)

/** The costumes drawn in this style so far; everyone else keeps the older figures until they're redrawn. */
const STYLED_COSTUMES: ReadonlySet<Costume> = new Set(['sergeant', 'bandit', 'witch', 'healer', 'warlord', 'baron', 'fallen-noble', 'matron', 'grandmother', 'priestess', 'ward'])

/** Whether a character is drawn in the three-quarter style: the hero, and the cast whose costumes are done. */
export function hasStoryFigure(features: CharacterFeatures): boolean {
  return !features.costume || STYLED_COSTUMES.has(features.costume)
}

// ── Drawing helpers ──

/**
 * Fills a polygon lit from the front (the viewer's left, where the figure faces), in five tones: a bright rim, a
 * light band, the base, a plum shadow, and a deep core shadow.
 */
function part(grid: PixelGrid, points: P[], color: string, light = 0.22, dark = 0.66): void {
  const probe = new PixelGrid(W, H)
  probe.polygon(points, '#000000')
  for (let y = 0; y < H; y++) {
    let [a, b] = [Infinity, -Infinity]
    for (let x = 0; x < W; x++) {
      if (probe.get(x, y)) {
        a = Math.min(a, x)
        b = Math.max(b, x)
      }
    }
    for (let x = a; x <= b; x++) {
      if (!probe.get(x, y)) {
        continue
      }
      const t = b === a ? 0.5 : (x - a) / (b - a)
      const tone = t < light * 0.45 ? lighter(color, 0.5) : t < light ? lighter(color, 0.22) : t > dark + (1 - dark) * 0.5 ? darker(color, 0.66) : t > dark ? darker(color) : color
      grid.set(x, y, tone)
    }
  }
}

function limb(grid: PixelGrid, from: P, to: P, width: number, color: string, endWidth = width): void {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
  const length = Math.hypot(dx, dy) || 1
  const [nx, ny] = [-dy / length, dx / length]
  part(grid, [
    [from[0] + (nx * width) / 2, from[1] + (ny * width) / 2],
    [to[0] + (nx * endWidth) / 2, to[1] + (ny * endWidth) / 2],
    [to[0] - (nx * endWidth) / 2, to[1] - (ny * endWidth) / 2],
    [from[0] - (nx * width) / 2, from[1] - (ny * width) / 2],
  ], color)
}

function oval(cx: number, cy: number, rx: number, ry: number, from = 0, to = Math.PI * 2, steps = 32): P[] {
  return Array.from({ length: steps + 1 }, (_, index) => {
    const angle = from + ((to - from) * index) / steps
    return [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)] as P
  })
}

function blob(grid: PixelGrid, cx: number, cy: number, rx: number, ry: number, color: string): void {
  part(grid, oval(cx, cy, rx, ry), color, 0.25, 0.62)
}

/** Paints a layer only over pixels already painted, so clothes never spill past the body under them. */
function within(grid: PixelGrid, paint: (layer: PixelGrid) => void): void {
  const layer = new PixelGrid(W, H)
  paint(layer)
  layer.cells.forEach((cell, index) => {
    if (cell && grid.cells[index]) {
      grid.cells[index] = cell
    }
  })
}

/** Darkens whatever is already painted in a box toward the shadow colour: a shadow cast by something above it. */
function castShadow(grid: PixelGrid, x0: number, y0: number, x1: number, y1: number, amount: number): void {
  for (let y = Math.round(y0); y <= Math.round(y1); y++) {
    for (let x = Math.round(x0); x <= Math.round(x1); x++) {
      const cell = grid.get(x, y)
      if (cell) {
        grid.set(x, y, mix(cell, SHADOW, amount))
      }
    }
  }
}

// ── What a figure looks like, worked out from its appearance and features ──

type Outfit =
  | 'armor'
  | 'robe'
  | 'cloak'
  | 'black-plate'
  | 'sergeant'
  | 'bandit'
  | 'witch'
  | 'healer'
  | 'warlord'
  | 'baron'
  | 'fallen-noble'
  | 'matron'
  | 'grandmother'
  | 'priestess'
  | 'ward'

/** Outfits with a skirt or robe down to the ankles instead of legs. */
const LONG_OUTFITS: ReadonlySet<Outfit> = new Set(['robe', 'witch', 'healer', 'matron', 'grandmother', 'priestess'])
const isLong = (outfit: Outfit) => LONG_OUTFITS.has(outfit)

/** The scarf, bandana, or veil a costume wears over its hair, if any. */
const SCARVES: Partial<Record<Outfit, string>> = { matron: '#c04848', grandmother: '#5a8ab0', priestess: '#ddd4bc' }
type HairStyle = 'short' | 'spiky' | 'long' | 'ponytail' | 'wavy' | 'mohawk' | 'topknot' | 'bald' | 'hidden'

interface Look {
  skin: string
  hair: string
  eyes: string
  hairStyle: HairStyle
  /** How broad the body is, 1 for most people. */
  build: number
  /** How tall, 1 for most people. */
  height: number
  outfit: Outfit
  /** The outfit's colour, lifted so it shades well. */
  cloth: string
  hooded: boolean
  appearance: Appearance
  features: CharacterFeatures
}

/** Outfit colours are deep; lifted a little toward a soft grey, so their shadows still have somewhere to go. */
const lift = (color: string) => mix(color, '#c8c0cc', 0.22)

function lookOf(appearance: Appearance, features: CharacterFeatures): Look {
  const costume = features.costume
  const outfit: Outfit = costume && STYLED_COSTUMES.has(costume) ? (costume as Outfit) : appearance.outfit
  const slim = outfit === 'witch' || outfit === 'healer' || outfit === 'priestess'
  const race = appearance.race
  let build = (slim ? 0.93 : 1) + (features.broad ? 0.08 : 0)
  let height = (slim ? 0.97 : 1) - (outfit === 'grandmother' || outfit === 'matron' ? 0.05 : 0)
  if (race === 'orc') {
    build += outfit === 'warlord' ? 0.22 : 0.1
    height += outfit === 'warlord' ? 0.12 : 0.04
  } else if (race === 'dwarf') {
    build += 0.16
    height -= 0.12
  } else if (race === 'elf') {
    build -= 0.05
    height += 0.03
  }
  const hooded = appearance.hat === 'none' && (appearance.outfit === 'cloak' || outfit === 'bandit')
  let hairStyle: HairStyle = appearance.hat === 'helm' || appearance.hat === 'plague-mask' ? 'hidden' : appearance.hairStyle
  if (hairStyle === 'long' && outfit === 'healer') {
    hairStyle = 'ponytail'
  } else if (hairStyle === 'long' && outfit === 'witch') {
    hairStyle = 'wavy'
  } else if (hairStyle === 'long' && outfit === 'grandmother') {
    // Gran's hair is pinned up under her headscarf.
    hairStyle = 'short'
  } else if (hooded && (hairStyle === 'spiky' || hairStyle === 'topknot' || hairStyle === 'mohawk')) {
    hairStyle = 'short'
  }
  const hair = colorOf(HAIR_COLORS, appearance.hairColor)
  return {
    skin: colorOf(SKIN_TONES, appearance.skin),
    // The darkest hair is lifted a touch, so its highlights still show.
    hair: appearance.hairColor === 'black' ? mix(hair, '#605078', 0.18) : hair,
    eyes: colorOf(EYE_COLORS, appearance.eyes),
    hairStyle,
    build,
    height,
    outfit,
    cloth: lift(colorOf(OUTFIT_COLORS, appearance.outfitColor)),
    hooded,
    appearance,
    features,
  }
}

// ── Poses ──

/** An arm as its elbow and hand, in fractions of the figure's height from its middle and its top. */
type Arm = readonly [P, P]

interface Arms {
  /** The arm on the side the figure faces, nearer the viewer's left. */
  far: Arm
  /** The arm on the far side of the body, nearer the viewer's right. */
  near: Arm
  /** Whether the far arm crosses in front of the body, as in a gesture. */
  farInFront?: boolean
  /** Whether the near arm crosses in front of the body too. */
  nearInFront?: boolean
}

const FAR_DOWN: Arm = [[-0.095, 0.42], [-0.1, 0.55]]
const NEAR_DOWN: Arm = [[0.1, 0.43], [0.095, 0.56]]
const NEAR_ON_HIP: Arm = [[0.16, 0.42], [0.085, 0.5]]

const ARMS: Record<Pose, Arms> = {
  stand: { far: FAR_DOWN, near: NEAR_DOWN },
  talk: { far: [[-0.12, 0.42], [-0.18, 0.36]], near: NEAR_DOWN, farInFront: true },
  point: { far: [[-0.15, 0.33], [-0.24, 0.31]], near: NEAR_DOWN, farInFront: true },
  'arms-crossed': { far: [[-0.09, 0.43], [0.05, 0.41]], near: [[0.1, 0.43], [-0.03, 0.43]], farInFront: true, nearInFront: true },
  'hand-on-hilt': { far: FAR_DOWN, near: [[0.12, 0.43], [0.07, 0.52]] },
  think: { far: [[-0.11, 0.42], [-0.09, 0.23]], near: [[0.08, 0.44], [-0.05, 0.43]], farInFront: true, nearInFront: true },
  shrug: { far: [[-0.13, 0.4], [-0.17, 0.33]], near: [[0.14, 0.4], [0.18, 0.33]], farInFront: true },
  fist: { far: [[-0.13, 0.3], [-0.12, 0.17]], near: NEAR_DOWN, farInFront: true },
  'hand-on-heart': { far: [[-0.1, 0.42], [-0.03, 0.36]], near: NEAR_DOWN, farInFront: true },
  bound: { far: [[-0.08, 0.43], [-0.03, 0.51]], near: [[0.08, 0.44], [0, 0.51]], farInFront: true, nearInFront: true },
  kneel: { far: [[-0.1, 0.42], [-0.13, 0.52]], near: [[0.11, 0.42], [0.08, 0.52]], farInFront: true },
  cheer: { far: [[-0.13, 0.22], [-0.13, 0.07]], near: [[0.14, 0.22], [0.15, 0.07]], farInFront: true },
  despair: { far: [[-0.11, 0.36], [-0.1, 0.19]], near: [[0.07, 0.36], [-0.03, 0.2]], farInFront: true, nearInFront: true },
  offer: { far: [[-0.14, 0.42], [-0.22, 0.42]], near: NEAR_DOWN, farInFront: true },
  salute: { far: [[-0.15, 0.26], [-0.1, 0.12]], near: NEAR_DOWN, farInFront: true },
  recoil: { far: [[-0.13, 0.32], [-0.11, 0.18]], near: [[0.15, 0.38], [0.21, 0.46]], farInFront: true },
  'stand-relaxed': { far: FAR_DOWN, near: NEAR_ON_HIP },
  'stand-hips': { far: [[-0.15, 0.42], [-0.075, 0.5]], near: NEAR_ON_HIP, farInFront: true },
  'stand-easy': { far: [[-0.08, 0.44], [0.03, 0.47]], near: NEAR_DOWN, farInFront: true },
}

/** How the feet stand: how far the front foot steps forward, and how far back and how bent the back leg is. */
interface Legs {
  front: number
  backKnee: number
  backFoot: number
  heel: number
}

const LEGS: Partial<Record<Pose, Legs>> = {
  'stand-relaxed': { front: -0.02, backKnee: 0.09, backFoot: 0.15, heel: 3 },
  'stand-hips': { front: -0.06, backKnee: 0.1, backFoot: 0.15, heel: 0 },
  'stand-easy': { front: -0.04, backKnee: 0.08, backFoot: 0.13, heel: 1 },
}
const USUAL_LEGS: Legs = { front: -0.03, backKnee: 0.075, backFoot: 0.12, heel: 1 }

// ── Faces ──

const SMILING: ReadonlySet<Expression> = new Set(['happy', 'laughing'])

// ── The figure ──

/** A story figure in the three-quarter style, turned toward where it's looking. */
/** Part of the way from one pose to another, for the moments while a character shifts their weight. */
export interface PoseBlend {
  from: Pose
  /** How far along: 0 is still the old pose, 1 is the new one. */
  amount: number
}

const between = (from: P, to: P, amount: number): P => [from[0] + (to[0] - from[0]) * amount, from[1] + (to[1] - from[1]) * amount]

/** Arms partway from one pose's to another's; which arm crosses in front follows the pose being moved into. */
function blendArms(from: Arms, to: Arms, amount: number): Arms {
  const arm = (a: Arm, b: Arm): Arm => [between(a[0], b[0], amount), between(a[1], b[1], amount)]
  return { ...to, far: arm(from.far, to.far), near: arm(from.near, to.near) }
}

function blendLegs(from: Legs, to: Legs, amount: number): Legs {
  const mixed = (a: number, b: number) => a + (b - a) * amount
  return { front: mixed(from.front, to.front), backKnee: mixed(from.backKnee, to.backKnee), backFoot: mixed(from.backFoot, to.backFoot), heel: Math.round(mixed(from.heel, to.heel)) }
}

export function paintStoryFigure(appearance: Appearance, pose: Pose, features: CharacterFeatures, face: Face, facing: StageFacing, blend?: PoseBlend): PixelGrid {
  const turnedLeft = paintTurnedLeft(lookOf(appearance, features), pose, face, blend)
  const grid = new PixelGrid(FIGURE_WIDTH, FIGURE_HEIGHT, 2)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      // Facing right is the mirror image; a figure looking straight out turns to the viewer's left.
      const cell = turnedLeft.get(facing === 'right' ? W - 1 - x : x, y)
      if (cell) {
        grid.setPixel(x, y, cell)
      }
    }
  }
  return grid
}

/** Where the near hand and the pipe's bowl are, in the stage's 32 by 46 grid, on a figure turned to the left. */
export function storyFigureAnchors(appearance: Appearance, features: CharacterFeatures, pose: Pose): { hand: P; pipe: P } {
  const frame = frameOf(lookOf(appearance, features), pose)
  const [, hand] = ARMS[pose].near
  return {
    hand: [frame.x(hand[0]) / 2, frame.y(hand[1]) / 2],
    pipe: [(frame.headX - frame.hx(0.2)) / 2, headFrame(frame).y(0.2) / 2],
  }
}

/** How much of the hero a portrait shows: the head, or the whole figure. */
export type PortraitFraming = 'face' | 'full'

/**
 * The part of a story figure a portrait shows, as an SVG viewBox in its real pixels. The face is a square centred on
 * the head, stretched upward for a tall hat so it's never cut off.
 */
export function storyPortraitView(appearance: Appearance, figure: PixelGrid, framing: PortraitFraming, facing: StageFacing): string {
  let [topmost, bottommost, leftmost, rightmost] = [H, 0, W, 0]
  figure.cells.forEach((cell, index) => {
    if (cell) {
      const [column, row] = [index % W, Math.floor(index / W)]
      topmost = Math.min(topmost, row)
      bottommost = Math.max(bottommost, row)
      leftmost = Math.min(leftmost, column)
      rightmost = Math.max(rightmost, column)
    }
  })
  if (framing === 'full') {
    // Head to toe with a little room all round, so the figure fills a tall frame.
    return `${leftmost - 2} ${topmost - 2} ${rightmost - leftmost + 5} ${bottommost - topmost + 5}`
  }
  const frame = headFrame(frameOf(lookOf(appearance, {}), 'stand'))
  // The face is turned toward the viewer's left, so its middle sits a little to that side of the head's.
  const faceX = frame.headX - frame.T * 0.03
  const headX = facing === 'right' ? W - faceX : faceX
  // From the top of the head (or hat) down to the chin and a little neck.
  const bottom = frame.headY + frame.T * 0.19
  const top = Math.min(bottom - frame.T * 0.36, topmost - 1)
  const size = Math.round(bottom - top)
  return `${Math.round(headX - size / 2)} ${Math.round(top)} ${size} ${size}`
}

/**
 * The figure's measurements: everything is placed as a fraction of its height. Breathing in lifts the shoulders, arms,
 * and chest by a pixel, a small shrug, while the head stays still and the legs and feet stay planted.
 */
function frameOf(look: Look, pose: Pose, inhaling = false) {
  const T = 72 * look.height
  const top = FEET - T
  const cx = W / 2
  // Kneeling, everything above the hips sinks.
  const drop = pose === 'kneel' ? T * 0.13 : 0
  const y = (fraction: number) => top + fraction * T + drop - (inhaling && fraction >= 0.25 && fraction < 0.5 ? 1 : 0)
  const x = (fraction: number) => cx + fraction * T * look.build
  const hx = (fraction: number) => fraction * T * (1 + (look.build - 1) * 0.25)
  return { T, top: top + drop, cx, y, x, hx, headX: cx + hx(0.01), headY: y(0.115) }
}

function paintTurnedLeft(look: Look, pose: Pose, face: Face, blend?: PoseBlend): PixelGrid {
  const g = new PixelGrid(W, H)
  const { appearance } = look
  const frame = frameOf(look, pose, face.inhaling)
  const { T, y: Y, x: X, hx: HX, headX } = frame
  const head = headFrame(frame)
  const { top, headY, y: HY } = head
  const s = look.build
  const kneeling = pose === 'kneel'
  const shoulderY = Y(0.27)
  const waistY = Y(0.44)
  const hipY = Y(0.57)
  const kneeY = Y(0.77)
  const ankle = FEET - T * 0.07
  const arms = blend ? blendArms(ARMS[blend.from], ARMS[pose], blend.amount) : ARMS[pose]
  const legs = blend ? blendLegs(LEGS[blend.from] ?? USUAL_LEGS, LEGS[pose] ?? USUAL_LEGS, blend.amount) : (LEGS[pose] ?? USUAL_LEGS)
  const long = isLong(look.outfit)
  const skinTones = [look.skin, lighter(look.skin, 0.5), lighter(look.skin, 0.22), darker(look.skin), darker(look.skin, 0.66)]
  const farShoulder: P = [X(-0.06), Y(0.3)]
  const nearShoulder: P = [X(0.075), Y(0.3)]
  const at = ([dx, dy]: P): P => [X(dx), Y(dy)]
  const [farElbow, farHand] = arms.far.map(at)
  const [nearElbow, nearHand] = arms.near.map(at)
  const sleeve = sleeveOf(look)

  // ── Behind the body ──
  if (appearance.race === 'tiefling') {
    // A thin tail curling out behind, ending in a spade.
    limb(g, [X(0.06), hipY - 2], [X(0.2), Y(0.7)], 2, look.skin, 1.5)
    limb(g, [X(0.2), Y(0.7)], [X(0.25), Y(0.6)], 1.5, look.skin)
    part(g, [[X(0.25) - 2, Y(0.6)], [X(0.25) + 2, Y(0.6) - 1], [X(0.26), Y(0.56)]], darker(look.skin, 0.2))
  }
  paintHairBehind(g, look, head)
  if (look.outfit === 'armor' || look.outfit === 'black-plate') {
    // A cape streaming out behind, edged in gold.
    const cape: P[] = [[X(0.01), shoulderY - 1], [X(0.11), shoulderY], [X(0.2), Y(0.62)], [X(0.22), Y(0.74)]]
    for (let index = 0; index <= 5; index++) {
      cape.push([X(0.22) - (T * s * 0.17 * index) / 5, Y(0.74) - (index % 2 ? 2.5 : 0) - index * 0.6])
    }
    part(g, cape, look.outfit === 'black-plate' ? darker(look.cloth, 0.3) : look.cloth, 0.15, 0.55)
    g.line(X(0.12), shoulderY + 2, X(0.2), Y(0.7), GOLD)
  }
  if (look.outfit === 'fallen-noble') {
    // A short travelling cape, faded and frayed at the hem.
    const cape: P[] = [[X(0.0), shoulderY - 1], [X(0.11), shoulderY], [X(0.17), Y(0.56)], [X(0.18), Y(0.64)]]
    for (let index = 0; index <= 4; index++) {
      cape.push([X(0.18) - (T * s * 0.13 * index) / 4, Y(0.64) - (index % 2 ? 2 : 0) - index * 0.5])
    }
    part(g, cape, '#5a3e5a', 0.15, 0.55)
  }
  if (look.outfit === 'priestess') {
    // Her veil falls behind her to the shoulder blades.
    part(g, [[headX - HX(0.03), headY - HX(0.1)], [headX + HX(0.15), headY], [X(0.14), Y(0.42)], [X(0.03), Y(0.4)]], SCARVES.priestess as string)
  }
  if (look.hooded) {
    // The back of the hood falls to the shoulders.
    part(g, [[headX - HX(0.02), headY - HX(0.08)], [headX + HX(0.15), headY], [X(0.12), shoulderY + 3], [X(0.02), shoulderY + 1]], hoodColor(look))
  }

  // ── Legs ──
  if (kneeling) {
    paintKneelingLegs(g, look, frame, hipY)
  } else {
    const backKnee: P = [X(legs.backKnee), kneeY + 1]
    const backAnkle: P = [X(legs.backFoot), ankle - 1 - legs.heel]
    if (!long) {
      limb(g, [X(0.045), hipY - 1], backKnee, T * s * 0.085, darker(look.skin, 0.12), T * s * 0.065)
      limb(g, backKnee, backAnkle, T * s * 0.065, darker(look.skin, 0.12), T * s * 0.048)
    }
    // The back foot, heel lifted, toes pointing the way the figure faces.
    part(g, [[backAnkle[0] - T * s * 0.03, backAnkle[1] - 1], [backAnkle[0] + T * s * 0.03, backAnkle[1] - 2], [backAnkle[0] + T * s * 0.02, FEET - 1], [backAnkle[0] - T * s * 0.1, FEET], [backAnkle[0] - T * s * 0.1, FEET - 2]], darker(look.skin, 0.12))
    const frontAnkle: P = [X(legs.front), ankle]
    if (!long) {
      part(g, [[X(-0.07), hipY - 1], [X(0.035), hipY - 1], [X(0.005), kneeY], [frontAnkle[0] + T * s * 0.025, frontAnkle[1]], [frontAnkle[0] - T * s * 0.025, frontAnkle[1]], [X(-0.07), kneeY]], look.skin)
    }
    part(g, [[frontAnkle[0] - T * s * 0.03, ankle - 1], [frontAnkle[0] + T * s * 0.035, ankle - 1], [frontAnkle[0] + T * s * 0.04, FEET], [frontAnkle[0] - T * s * 0.13, FEET], [frontAnkle[0] - T * s * 0.12, FEET - 2.5]], look.skin)
  }

  // ── The far arm, behind the body unless it's gesturing ──
  const paintArm = (shoulder: P, elbow: P, hand: P, shade: number) => {
    const color = (base: string) => (shade ? darker(base, shade) : base)
    limb(g, shoulder, elbow, T * s * 0.065, color(look.skin), T * s * 0.055)
    limb(g, elbow, hand, T * s * 0.055, color(look.skin), T * s * 0.05)
    if (sleeve) {
      limb(g, shoulder, elbow, T * s * 0.08, color(sleeve), T * s * 0.07)
      const cuff: P = [elbow[0] + (hand[0] - elbow[0]) * 0.7, elbow[1] + (hand[1] - elbow[1]) * 0.7]
      limb(g, elbow, cuff, T * s * 0.07, color(sleeve), T * s * 0.065)
    }
    if (look.features.warPaint && look.outfit === 'warlord') {
      // Iron bracers on the forearms.
      const bracer: P = [elbow[0] + (hand[0] - elbow[0]) * 0.55, elbow[1] + (hand[1] - elbow[1]) * 0.55]
      limb(g, bracer, [elbow[0] + (hand[0] - elbow[0]) * 0.8, elbow[1] + (hand[1] - elbow[1]) * 0.8], T * s * 0.07, '#8a96a4')
    }
    blob(g, hand[0], hand[1], T * s * 0.032, T * s * 0.04, color(look.skin))
  }
  const farRaised = farHand[1] < Y(0.25)
  if (!arms.farInFront) {
    paintArm(farShoulder, farElbow, farHand, 0.12)
  }

  // ── Torso and neck ──
  part(g, [[X(-0.07), shoulderY], [X(0.095), shoulderY], [X(0.1), Y(0.34)], [X(0.07), waistY], [X(0.085), hipY], [X(-0.075), hipY], [X(-0.065), waistY], [X(-0.1), Y(0.36)], [X(-0.09), Y(0.3)]], look.skin)
  // The neck: its front tucks in under the chin, its back runs smoothly down from just under the ear, and the jaw
  // shades its top.
  const neckFront: P = [headX - HX(0.045), HY(0.215)]
  const neckBack: P = [headX + HX(0.055), HY(0.185)]
  part(g, [neckBack, [X(0.045), HY(0.235)], [X(0.05), shoulderY + 1], [X(-0.035), shoulderY + 1], [neckFront[0] + 1, neckFront[1] + 2], neckFront], look.skin)
  part(g, [neckBack, [X(0.045), HY(0.235)], [neckFront[0] + 1, HY(0.245)], neckFront], darker(look.skin, 0.38), 0.05, 0.9)

  paintClothes(g, look, frame, pose)

  // ── The near arm, and what it holds ──
  if (!arms.nearInFront) {
    paintArm(nearShoulder, nearElbow, nearHand, 0)
  }
  paintShoulderPiece(g, look, nearShoulder, T * s)
  paintHeld(g, look, frame, nearHand, farHand)
  if (arms.nearInFront && !(nearHand[1] < Y(0.25))) {
    paintArm(nearShoulder, nearElbow, nearHand, 0)
  }
  if (arms.farInFront && !farRaised) {
    paintArm(farShoulder, farElbow, farHand, 0)
  }
  if (pose === 'bound') {
    g.rect(Math.round(X(-0.07)), Math.round(Y(0.5)), Math.round(X(0.02)), Math.round(Y(0.52)), (px) => (px % 2 ? '#a08a5a' : '#7a6a42'))
  }

  // ── The head ──
  paintHead(g, look, head, face)
  paintHairAndHats(g, look, head)

  // Hands raised to the face or over the head are drawn over it.
  if (arms.nearInFront && nearHand[1] < Y(0.25)) {
    paintArm(nearShoulder, nearElbow, nearHand, 0)
  }
  if (arms.farInFront && farRaised) {
    paintArm(farShoulder, farElbow, farHand, 0)
  }

  // ── Cast shadows: the head on the chest, hair on the brow, hats on the face, the body on the back leg ──
  castShadow(g, X(-0.07), shoulderY, X(0.06), shoulderY + 2, 0.3)
  const eyeTop = Math.round(HY(0.125))
  if (look.hairStyle !== 'bald' && look.hairStyle !== 'hidden') {
    for (let px = Math.round(headX - HX(0.13)); px <= Math.round(headX + HX(0.05)); px++) {
      for (let py = Math.round(top + 4); py < eyeTop + 2; py++) {
        const cell = g.get(px, py)
        const above = g.get(px, py - 1)
        if (cell && skinTones.includes(cell) && above && !skinTones.includes(above)) {
          g.set(px, py, mix(cell, SHADOW, 0.28))
        }
      }
    }
  }
  if (!kneeling) {
    castShadow(g, X(0.03), kneeY - 2, X(0.18), FEET, 0.12)
  }

  // A dark plum outline, tinted toward what it edges.
  const edges: [number, number, string][] = []
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      if (g.get(px, py)) {
        continue
      }
      const neighbour = [g.get(px + 1, py), g.get(px - 1, py), g.get(px, py + 1), g.get(px, py - 1)].find((cell) => cell)
      if (neighbour) {
        edges.push([px, py, mix(neighbour, LINE, 0.8)])
      }
    }
  }
  for (const [px, py, color] of edges) {
    g.set(px, py, color)
  }
  return g
}

type Frame = ReturnType<typeof frameOf>

/**
 * The frame the head is drawn in: lifted a few pixels above the shoulders, so the neck shows between chin and collar.
 * The tallest figures, like Gorrak, lift less, so a topknot or hat still fits in the frame.
 */
function headFrame(frame: Frame): Frame {
  const lift = Math.max(0, Math.min(Math.round(frame.T * 0.015), Math.round(frame.top - 7)))
  return { ...frame, y: (fraction: number) => frame.y(fraction) - lift, top: frame.top - lift, headY: frame.headY - lift }
}

/** The colour of a figure's sleeves, or null for bare arms. */
function sleeveOf(look: Look): string | null {
  switch (look.outfit) {
    case 'warlord':
      return null
    case 'armor':
      return STEEL
    case 'black-plate':
      return '#4a4858'
    case 'bandit':
      return '#604c3e'
    default:
      return torsoColor(look)
  }
}

/** What covers the chest and the arms. */
function torsoColor(look: Look): string {
  switch (look.outfit) {
    case 'baron':
      return '#6a4a8a'
    case 'fallen-noble':
      return '#7a5a7a'
    case 'ward':
      return '#8a8680'
    case 'matron':
      return '#8a6a5a'
    case 'grandmother':
      return '#7a8ab0'
    case 'priestess':
      return '#e8e0cc'
    default:
      return isLong(look.outfit) ? skirtColor(look) : look.cloth
  }
}

function hoodColor(look: Look): string {
  return look.outfit === 'bandit' ? '#2a3658' : look.cloth
}

function paintKneelingLegs(g: PixelGrid, look: Look, frame: Frame, hipY: number): void {
  const { T, x: X } = frame
  const s = look.build
  const long = isLong(look.outfit)
  const legColor = legsColor(look)
  const bootColor = bootsColor(look)
  if (long) {
    // A long skirt pools on the ground.
    const hem = FEET - 1
    part(g, [[X(-0.09), hipY - 3], [X(0.1), hipY - 3], [X(0.2), hem], [X(-0.2), hem]], skirtColor(look))
    return
  }
  // The back knee rests on the ground, its shin lying flat behind; the front thigh juts forward to a raised knee.
  limb(g, [X(0.04), hipY], [X(0.06), FEET - 2], T * s * 0.08, darker(legColor, 0.12), T * s * 0.065)
  limb(g, [X(0.06), FEET - 2], [X(0.2), FEET - 2], T * s * 0.06, darker(legColor, 0.12))
  part(g, [[X(0.19), FEET - 5], [X(0.25), FEET - 4], [X(0.25), FEET], [X(0.19), FEET]], darker(bootColor, 0.12))
  limb(g, [X(-0.02), hipY], [X(-0.14), hipY + 1], T * s * 0.085, legColor, T * s * 0.07)
  limb(g, [X(-0.14), hipY], [X(-0.14), FEET - 3], T * s * 0.065, legColor, T * s * 0.05)
  part(g, [[X(-0.17), FEET - 6], [X(-0.11), FEET - 6], [X(-0.11), FEET], [X(-0.24), FEET], [X(-0.23), FEET - 2]], bootColor)
}

function legsColor(look: Look): string {
  switch (look.outfit) {
    case 'warlord':
      return look.skin
    case 'black-plate':
      return '#3c3a48'
    case 'sergeant':
      return '#4a4238'
    case 'bandit':
      return '#3a3434'
    case 'baron':
      return '#3a3448'
    case 'fallen-noble':
      return '#5a5060'
    case 'ward':
      return '#6a6058'
    default:
      return '#4a4458'
  }
}

function bootsColor(look: Look): string {
  switch (look.outfit) {
    case 'black-plate':
    case 'baron':
      return '#2a2834'
    case 'sergeant':
    case 'bandit':
    case 'matron':
      return '#2e2420'
    case 'ward':
    case 'fallen-noble':
      return '#4a3a30'
    case 'priestess':
      return '#8a7a60'
    default:
      return '#6a4430'
  }
}

function skirtColor(look: Look): string {
  switch (look.outfit) {
    case 'witch':
      return '#5c566c'
    case 'matron':
      return '#7a6a5a'
    case 'grandmother':
      return '#6a7aa4'
    case 'priestess':
      return '#e8e0cc'
    default:
      return look.cloth
  }
}

function paintHairBehind(g: PixelGrid, look: Look, frame: Frame): void {
  const { headX, hx: HX, y: Y } = frame
  if (look.hairStyle === 'long' || look.hairStyle === 'wavy') {
    const reach = look.hairStyle === 'wavy' ? Y(0.55) : Y(0.42)
    part(g, [[headX - HX(0.02), Y(0.06)], [headX + HX(0.13), Y(0.08)], [headX + HX(0.15), reach - 4], [headX + HX(0.1), reach], [headX + HX(0.02), reach - 2], [headX - HX(0.02), Y(0.24)]], look.hair)
  }
  if (look.hairStyle === 'ponytail') {
    part(g, [[headX + HX(0.09), Y(0.07)], [headX + HX(0.16), Y(0.1)], [headX + HX(0.2), Y(0.3)], [headX + HX(0.16), Y(0.44)], [headX + HX(0.1), Y(0.36)], [headX + HX(0.1), Y(0.16)]], look.hair)
  }
  if (look.outfit === 'healer') {
    // The headband's ribbons stream out behind.
    limb(g, [headX + HX(0.11), Y(0.06)], [headX + HX(0.22), Y(0.16)], 2, '#e86a8a', 1.5)
    limb(g, [headX + HX(0.11), Y(0.07)], [headX + HX(0.19), Y(0.2)], 2, '#d05070', 1.5)
  }
}

/** Clothes over the body, from the legs up, then each outfit's own details. */
function paintClothes(g: PixelGrid, look: Look, frame: Frame, pose: Pose): void {
  const { T, cx, x: X, y: Y } = frame
  const s = look.build
  const shoulderY = Y(0.27)
  const waistY = Y(0.44)
  const hipY = Y(0.57)
  const ankle = FEET - T * 0.07
  const neckY = Y(0.255)
  const clothe = (color: string, from: number, to: number) =>
    within(g, (layer) => layer.rect(0, Math.round(from), W, Math.round(to), (px) => (px < cx - T * s * 0.05 ? lighter(color) : px > cx + T * s * 0.05 ? darker(color) : color)))
  const outfit = look.outfit
  const long = isLong(outfit)

  if (!long && outfit !== 'warlord') {
    clothe(legsColor(look), Y(0.52), ankle)
  }
  within(g, (layer) => layer.rect(0, Math.round(Y(0.82) - (pose === 'kneel' ? T * 0.13 : 0)), W, H, (px, py) => (py >= FEET - 1 ? darker(bootsColor(look), 0.55) : px < cx - T * s * 0.08 ? lighter(bootsColor(look), 0.2) : bootsColor(look))))

  if (long && pose !== 'kneel') {
    const hem = FEET - 4
    const flare = T * s * 0.16
    const skirt: P[] = [[X(-0.07), waistY], [X(0.075), waistY], [cx + flare, hem]]
    for (let index = 0; index <= 8; index++) {
      skirt.push([cx + flare - (T * s * 0.36 * index) / 8, hem + (index % 2 ? 1 : 0)])
    }
    part(g, skirt, skirtColor(look))
    if (outfit === 'witch' || look.features.soot) {
      for (let px = Math.round(cx - T * s * 0.2); px <= Math.round(cx + flare); px++) {
        g.set(px, hem + (px % 2), px % 3 ? '#e2803a' : '#ffc060')
      }
    } else if (outfit === 'robe') {
      g.line(cx - T * s * 0.2, hem, cx + flare, hem, GOLD)
    }
  }
  if (outfit === 'warlord') {
    part(g, [[X(-0.09), Y(0.52)], [X(0.09), Y(0.52)], [X(0.11), Y(0.74)], [X(-0.12), Y(0.74)]], look.cloth)
  } else {
    clothe(outfit === 'armor' ? STEEL : outfit === 'black-plate' ? '#4a4858' : outfit === 'bandit' ? '#3a4664' : torsoColor(look), shoulderY - 1, long ? waistY : Y(0.54))
  }
  if (!long) {
    g.rect(Math.round(X(-0.08)), Math.round(Y(0.52)), Math.round(X(0.085)), Math.round(Y(0.52) + 1), '#4a3020')
    g.rect(Math.round(X(-0.06)), Math.round(Y(0.52)), Math.round(X(-0.06)) + 1, Math.round(Y(0.52) + 1), GOLD)
  }

  switch (outfit) {
    case 'armor':
    case 'black-plate': {
      // A tabard trimmed in gold over the plate, a scarf at the throat, a belt pouch.
      const tabard = outfit === 'black-plate' ? darker(look.cloth, 0.2) : look.cloth
      part(g, [[X(-0.075), shoulderY + 1], [X(0.04), shoulderY + 1], [X(0.045), Y(0.75)], [X(-0.09), Y(0.75)]], tabard)
      g.line(X(-0.075), shoulderY + 2, X(-0.09), Y(0.74), GOLD)
      g.line(X(0.04), shoulderY + 2, X(0.045), Y(0.74), GOLD)
      g.rect(Math.round(X(-0.09)), Math.round(Y(0.74)), Math.round(X(0.045)), Math.round(Y(0.74)), GOLD)
      blob(g, X(-0.02), Y(0.36), 1.6, 2.2, GOLD)
      part(g, [[X(-0.12), Y(0.53)], [X(-0.065), Y(0.53)], [X(-0.065), Y(0.6)], [X(-0.12), Y(0.6)]], '#7a5030')
      part(g, [[X(-0.06), neckY + 1], [X(0.06), neckY], [X(0.07), neckY + 4], [X(-0.07), neckY + 4]], outfit === 'black-plate' ? '#b02a2a' : '#c8323e')
      if (outfit === 'black-plate') {
        // Ember-bright seams glowing between the black plates.
        for (const fraction of [0.4, 0.48]) {
          g.line(X(-0.06), Y(fraction), X(-0.04), Y(fraction), '#ff7a3a')
        }
      }
      break
    }
    case 'robe': {
      // A sash at the waist with a trailing tail, and a gold-trimmed collar.
      g.rect(Math.round(X(-0.075)), Math.round(waistY - 1), Math.round(X(0.08)), Math.round(waistY + 1), GOLD)
      limb(g, [X(-0.06), waistY + 1], [X(-0.09), Y(0.62)], 2.2, GOLD, 1.6)
      g.line(X(-0.06), shoulderY + 1, X(-0.01), Y(0.33), GOLD)
      break
    }
    case 'cloak': {
      // The cloak hangs from the shoulders over a leather jerkin, a clasp at the throat.
      part(g, [[X(0.1), shoulderY + 1], [X(-0.02), shoulderY], [X(-0.02), hipY], [X(-0.03), Y(0.8)], [X(0.15), Y(0.8)], [X(0.09), waistY]], look.cloth)
      part(g, [[X(-0.09), Y(0.3)], [X(-0.06), shoulderY], [X(-0.06), hipY], [X(-0.1), Y(0.78)], [X(-0.14), Y(0.76)], [X(-0.07), waistY]], look.cloth)
      blob(g, X(-0.04), neckY + 2, 1.5, 1.5, GOLD)
      break
    }
    case 'sergeant': {
      // An old soldier's coat: brass buttons, a red sash, a row of medal ribbons.
      part(g, [[X(0.1), shoulderY + 1], [X(-0.02), shoulderY], [X(-0.02), hipY], [X(-0.03), Y(0.78)], [X(0.13), Y(0.78)], [X(0.085), waistY]], look.cloth)
      part(g, [[X(-0.09), Y(0.3)], [X(-0.06), shoulderY], [X(-0.06), hipY], [X(-0.1), Y(0.76)], [X(-0.13), Y(0.74)], [X(-0.07), waistY]], look.cloth)
      for (let py = Math.round(shoulderY + 3); py < hipY; py += 3) {
        g.set(Math.round(X(-0.04)), py, '#e0b850')
      }
      limb(g, [X(0.08), shoulderY + 1], [X(-0.07), Y(0.5)], 3, '#b8323c')
      for (const [index, color] of ['#3a6ad0', '#e8c048', '#c83a3a'].entries()) {
        g.rect(Math.round(X(-0.07)) + index * 2, Math.round(shoulderY + 4), Math.round(X(-0.07)) + index * 2, Math.round(shoulderY + 5), color)
        g.set(Math.round(X(-0.07)) + index * 2, Math.round(shoulderY + 6), GOLD)
      }
      if (look.features.carving) {
        // The little wooden bird Wren carved, hanging from the belt.
        g.line(X(0.02), Y(0.53), X(0.02), Y(0.57), '#8a6a48')
        blob(g, X(0.025), Y(0.59), 1.6, 1.2, '#b08850')
      }
      break
    }
    case 'bandit': {
      // A long patched coat over a shirt, crossed belts with a dagger, a red neckerchief.
      part(g, [[X(0.1), shoulderY + 1], [X(-0.02), shoulderY], [X(-0.02), hipY], [X(-0.03), Y(0.78)], [X(0.13), Y(0.78)], [X(0.085), waistY]], '#604c3e')
      part(g, [[X(-0.09), Y(0.3)], [X(-0.06), shoulderY], [X(-0.06), hipY], [X(-0.1), Y(0.76)], [X(-0.13), Y(0.74)], [X(-0.07), waistY]], '#604c3e')
      limb(g, [X(0.08), shoulderY + 1], [X(-0.07), Y(0.52)], 2.4, '#3a2a20')
      limb(g, [X(-0.06), shoulderY + 1], [X(0.08), Y(0.52)], 2.4, '#3a2a20')
      g.set(Math.round(X(0)), Math.round(Y(0.41)), GOLD)
      limb(g, [X(-0.05), Y(0.45)], [X(-0.11), Y(0.42)], 1.6, STEEL)
      g.rect(Math.round(X(-0.05)), Math.round(Y(0.44)), Math.round(X(-0.03)), Math.round(Y(0.46)), '#5a3a28')
      if (look.features.patched) {
        part(g, [[X(0.06), Y(0.62)], [X(0.11), Y(0.62)], [X(0.11), Y(0.68)], [X(0.06), Y(0.68)]], '#7a6a50')
        for (let py = Math.round(Y(0.62)); py <= Math.round(Y(0.68)); py += 2) {
          g.set(Math.round(X(0.06)), py, '#2a2018')
        }
      }
      part(g, [[X(-0.06), neckY - 1], [X(0.06), neckY - 2], [X(0.06), neckY + 2], [X(-0.01), Y(0.33)], [X(-0.07), neckY + 2]], look.appearance.outfitColor === 'crimson' ? '#e8b33a' : '#c03838')
      break
    }
    case 'witch': {
      // A violet sash with a trailing tail, and a necklace of beads.
      g.rect(Math.round(X(-0.075)), Math.round(waistY - 1), Math.round(X(0.08)), Math.round(waistY + 1), '#7a3a8a')
      limb(g, [X(-0.06), waistY + 1], [X(-0.09), Y(0.62)], 2.2, '#7a3a8a', 1.6)
      for (let index = 0; index <= 6; index++) {
        const px = X(-0.06) + (index * T * s * 0.12) / 6
        g.set(Math.round(px), Math.round(neckY + 2 + Math.sin((index / 6) * Math.PI) * 3), index % 2 ? GOLD : '#7ad0c8')
      }
      break
    }
    case 'healer': {
      // An apron with a green leaf, herb pouches and bandage rolls at the belt.
      if (pose !== 'kneel') {
        part(g, [[X(-0.08), waistY + 1], [X(0.02), waistY + 1], [X(0.03), Y(0.82)], [X(-0.15), Y(0.82)]], '#f0eade')
        blob(g, X(-0.05), Y(0.52), 1.4, 2, '#5a8a4a')
      }
      g.rect(Math.round(X(-0.07)), Math.round(waistY), Math.round(X(0.075)), Math.round(waistY + 1), darker(look.cloth, 0.5))
      part(g, [[X(-0.09), waistY + 1], [X(-0.05), waistY + 1], [X(-0.05), waistY + 5], [X(-0.09), waistY + 5]], '#8a6a48')
      g.set(Math.round(X(-0.07)), Math.round(waistY + 2), '#7ab858')
      for (const dy of [0, 3]) {
        g.rect(Math.round(X(0.02)), Math.round(waistY + 1 + dy), Math.round(X(0.05)), Math.round(waistY + 2 + dy), '#f0ece4')
      }
      // A satchel at the hip on a strap across the chest.
      part(g, [[X(0.06), Y(0.53)], [X(0.15), Y(0.53)], [X(0.16), Y(0.63)], [X(0.06), Y(0.63)]], '#8a6a48')
      g.line(X(-0.07), shoulderY + 1, X(0.08), Y(0.53), LEATHER)
      break
    }
    case 'baron': {
      // A long violet coat over black, an ermine collar, and his gold chain of office with a ruby.
      const coat = torsoColor(look)
      part(g, [[X(0.1), shoulderY + 1], [X(-0.02), shoulderY], [X(-0.02), hipY], [X(-0.03), Y(0.8)], [X(0.14), Y(0.8)], [X(0.085), waistY]], coat)
      part(g, [[X(-0.09), Y(0.3)], [X(-0.06), shoulderY], [X(-0.06), hipY], [X(-0.1), Y(0.78)], [X(-0.14), Y(0.76)], [X(-0.07), waistY]], coat)
      g.line(X(-0.06), Y(0.5), X(-0.11), Y(0.77), '#f4f0ec')
      g.rect(Math.round(X(-0.08)), Math.round(Y(0.5)), Math.round(X(0.085)), Math.round(Y(0.5) + 1), '#2a2430')
      paintErmine(g, [[X(-0.1), shoulderY - 1], [X(0.12), shoulderY - 1], [X(0.1), shoulderY + 4], [X(-0.02), shoulderY + 6], [X(-0.1), shoulderY + 4]])
      for (let index = 0; index <= 6; index++) {
        const px = X(-0.07) + (index * T * s * 0.15) / 6
        g.set(Math.round(px), Math.round(shoulderY + 5 + Math.sin((index / 6) * Math.PI) * 6), GOLD)
      }
      blob(g, X(0.005), shoulderY + 12, 1.6, 1.8, '#c02838')
      break
    }
    case 'fallen-noble': {
      // A once-fine doublet, a frayed white collar, House Varn's tower in tarnished gold, and the family sword.
      g.rect(Math.round(X(-0.07)), Math.round(shoulderY), Math.round(X(0.09)), Math.round(shoulderY + 1), '#f0e8e0')
      part(g, [[X(-0.045), Y(0.33)], [X(0.0), Y(0.33)], [X(0.0), Y(0.4)], [X(-0.045), Y(0.4)]], '#c8a050', 0.3, 0.7)
      g.rect(Math.round(X(-0.035)), Math.round(Y(0.31)), Math.round(X(-0.01)), Math.round(Y(0.33)), '#c8a050')
      g.set(Math.round(X(-0.022)), Math.round(Y(0.37)), torsoColor(look))
      if (look.features.patched) {
        part(g, [[X(0.04), Y(0.42)], [X(0.08), Y(0.42)], [X(0.08), Y(0.47)], [X(0.04), Y(0.47)]], '#6a5a6a')
      }
      limb(g, [X(-0.03), Y(0.53)], [X(-0.14), Y(0.85)], 2.2, '#c0c4c8')
      g.rect(Math.round(X(-0.06)), Math.round(Y(0.52) - 1), Math.round(X(0.0)), Math.round(Y(0.52) - 1), '#c8a050')
      break
    }
    case 'matron': {
      // A patchwork skirt, a ring of keys at her belt, and a shawl knotted at the chest.
      g.rect(Math.round(X(-0.075)), Math.round(waistY - 1), Math.round(X(0.08)), Math.round(waistY), LEATHER)
      if (pose !== 'kneel') {
        for (const [dx, dy, color] of [[-0.12, 0.6, '#8a5a6a'], [0.04, 0.66, '#5a7a8a'], [-0.06, 0.74, '#6a8a5a'], [0.1, 0.78, '#a07a4a']] as const) {
          part(g, [[X(dx), Y(dy)], [X(dx + 0.05), Y(dy)], [X(dx + 0.05), Y(dy + 0.05)], [X(dx), Y(dy + 0.05)]], color)
        }
      }
      blob(g, X(-0.03), waistY + 4, 2.2, 2.2, GOLD)
      blob(g, X(-0.03), waistY + 4, 0.9, 0.9, LEATHER)
      part(g, [[X(-0.09), shoulderY], [X(0.11), shoulderY], [X(0.0), Y(0.38)]], '#4a6a5a')
      break
    }
    case 'grandmother': {
      // A white apron over her blue dress, and a checked shawl round her shoulders.
      if (pose !== 'kneel') {
        part(g, [[X(-0.08), waistY], [X(0.03), waistY], [X(0.05), Y(0.84)], [X(-0.15), Y(0.84)]], '#f4f0e8')
      }
      g.rect(Math.round(X(-0.075)), Math.round(waistY - 1), Math.round(X(0.08)), Math.round(waistY), '#e0d8c8')
      const shawl = new PixelGrid(W, H)
      shawl.polygon([[X(-0.11), shoulderY - 1], [X(0.13), shoulderY - 1], [X(0.0), Y(0.4)]], '#000000')
      for (let py = 0; py < H; py++) {
        for (let px = 0; px < W; px++) {
          if (shawl.get(px, py)) {
            const check = (Math.floor(px / 2) + Math.floor(py / 2)) % 2 ? '#c07a5a' : '#d8a080'
            g.set(px, py, px > X(0.05) ? darker(check, 0.3) : check)
          }
        }
      }
      break
    }
    case 'priestess': {
      // White bands crossed over her robe, a rope belt, and the fallen god's ember at her heart.
      g.line(X(-0.07), shoulderY + 1, X(0.06), waistY, '#f8f4e8')
      g.line(X(0.08), shoulderY + 1, X(-0.06), waistY, '#f8f4e8')
      g.rect(Math.round(X(-0.075)), Math.round(waistY - 1), Math.round(X(0.08)), Math.round(waistY + 1), '#c8a070')
      limb(g, [X(-0.05), waistY + 1], [X(-0.07), Y(0.66)], 1.6, '#c8a070', 1.2)
      blob(g, X(0.0), Y(0.36), 1.6, 1.8, '#ff8a3a')
      g.set(Math.round(X(-0.005)), Math.round(Y(0.355)), '#ffd070')
      break
    }
    case 'ward': {
      // A grey smock far too big for him, hanging past his knees, with a rope belt and a darn or two.
      if (pose !== 'kneel') {
        part(g, [[X(-0.08), waistY], [X(0.09), waistY], [X(0.12), Y(0.68)], [X(-0.12), Y(0.68)]], torsoColor(look))
      }
      g.rect(Math.round(X(-0.08)), Math.round(waistY), Math.round(X(0.09)), Math.round(waistY + 1), '#a08a5a')
      g.set(Math.round(X(-0.03)), Math.round(Y(0.36)), darker(torsoColor(look), 0.4))
      g.set(Math.round(X(0.05)), Math.round(Y(0.6)), darker(torsoColor(look), 0.4))
      g.rect(Math.round(X(-0.06)), Math.round(shoulderY), Math.round(X(0.08)), Math.round(shoulderY), lighter(torsoColor(look), 0.3))
      break
    }
    case 'warlord': {
      // A strap across the bare chest, a belt, and a necklace of bones.
      limb(g, [X(0.08), shoulderY + 1], [X(-0.07), Y(0.52)], 2.6, LEATHER)
      g.rect(Math.round(X(-0.08)), Math.round(Y(0.52)), Math.round(X(0.085)), Math.round(Y(0.52) + 1), '#4a3020')
      for (let index = 0; index <= 6; index++) {
        const px = X(-0.06) + (index * T * s * 0.13) / 6
        const py = neckY + 1 + Math.sin((index / 6) * Math.PI) * 4
        g.rect(Math.round(px), Math.round(py), Math.round(px), Math.round(py + (index % 2 ? 2 : 1)), '#f0e8d4')
      }
      break
    }
  }
  if (look.features.bandage) {
    // A bandage wound round the near forearm.
    for (const fraction of [0.47, 0.5]) {
      g.line(X(0.08), Y(fraction), X(0.12), Y(fraction), '#e8e0d0')
    }
  }
}

/** White fur flecked with black tails, as on a lord's collar. */
function paintErmine(g: PixelGrid, points: P[]): void {
  part(g, points, '#f4f0ec', 0.2, 0.7)
  const fur = new PixelGrid(W, H)
  fur.polygon(points, '#000000')
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      if (fur.get(px, py) && (px * 3 + py * 5) % 11 === 0) {
        g.set(px, py, '#2a2430')
      }
    }
  }
}

/** A plate, an epaulette, or a pelt over the near shoulder. */
function paintShoulderPiece(g: PixelGrid, look: Look, shoulder: P, size: number): void {
  const [sx, sy] = shoulder
  if (look.outfit === 'armor' || look.outfit === 'black-plate') {
    part(g, oval(sx + 1, sy - 0.5, size * 0.055, size * 0.04, Math.PI, Math.PI * 2), look.outfit === 'armor' ? '#b8c0cc' : '#3c3a48', 0.2, 0.6)
    g.line(sx - size * 0.04, sy, sx + size * 0.06, sy, GOLD)
  } else if (look.outfit === 'sergeant') {
    part(g, [[sx - size * 0.035, sy - 2], [sx + size * 0.05, sy - 2], [sx + size * 0.05, sy], [sx - size * 0.035, sy]], '#d8b048')
    for (let px = Math.round(sx - size * 0.03); px <= Math.round(sx + size * 0.045); px += 2) {
      g.set(px, Math.round(sy + 1), '#d8b048')
    }
  } else if (look.outfit === 'baron') {
    paintErmine(g, oval(sx + 1, sy, size * 0.06, size * 0.045, Math.PI, Math.PI * 2))
  } else if (look.outfit === 'warlord') {
    const pelt: P[] = [[sx - size * 0.07, sy - 3], [sx + size * 0.06, sy - 3], [sx + size * 0.07, sy + 4]]
    for (let index = 0; index <= 6; index++) {
      pelt.push([sx + size * 0.07 - (size * 0.14 * index) / 6, sy + 4 + (index % 2 ? 2.5 : 0)])
    }
    part(g, pelt, '#8a6440', 0.2, 0.6)
  }
}

/** What the figure carries: a staff or a weapon in the near hand, a sword sheathed at the hip, a jar of moths. */
function paintHeld(g: PixelGrid, look: Look, frame: Frame, nearHand: P, farHand: P): void {
  const { x: X, y: Y } = frame
  const [hx, hy] = nearHand
  // How high a long weapon's head rises above the hand, held lower when the hand is raised so it stays in the frame.
  const head = (above: number) => Math.max(hy - above, 4)
  const shaft = (top: number, color: string) => {
    g.line(hx + 1, top, hx + 1, Math.min(FEET - 1, hy + 18), color)
    g.line(hx + 2, top, hx + 2, Math.min(FEET - 1, hy + 18), darker(color, 0.3))
  }
  if (look.features.greatAxe) {
    const axeTop = head(26) + 5
    shaft(axeTop, LEATHER)
    part(g, [[hx + 3, axeTop - 1], [hx + 12, axeTop - 5], [hx + 12, axeTop + 10], [hx + 3, axeTop + 7]], STEEL)
  }
  if (look.outfit === 'witch') {
    // A jar of moths in the far hand, glowing faintly.
    const [jx, jy] = farHand
    part(g, [[jx - 3, jy + 1], [jx + 2, jy + 1], [jx + 2, jy + 7], [jx - 3, jy + 7]], '#90b0c8')
    g.rect(Math.round(jx - 3), Math.round(jy), Math.round(jx + 2), Math.round(jy), '#5a4a3a')
    for (const [dx, dy] of [[-1, 3], [0, 5]]) {
      g.set(Math.round(jx + dx), Math.round(jy + dy), '#f0e4c8')
    }
    g.set(Math.round(jx - 2), Math.round(jy + 6), mix('#ffe080', '#90b0c8', 0.4))
  }
  if (look.outfit === 'matron' && hy > Y(0.45)) {
    // A crooked cane, its handle hooked over her hand.
    limb(g, [hx + 1, hy], [hx + 2, FEET - 1], 2, '#7a5030')
    limb(g, [hx - 2, hy - 1], [hx + 1.5, hy - 2], 2, '#7a5030')
  }
  switch (look.appearance.heldItem) {
    case 'sword':
      // Sheathed at the back hip, a gold crossguard.
      limb(g, [X(0.06), Y(0.53)], [X(0.16), Y(0.85)], 2.2, '#6a5a60')
      g.rect(Math.round(X(0.03)), Math.round(Y(0.52) - 1), Math.round(X(0.09)), Math.round(Y(0.52) - 1), GOLD)
      break
    case 'flame-sword':
      // Held point-down, the blade wreathed in flame.
      g.line(hx + 1, hy + 2, hx + 1, Math.min(FEET - 2, hy + 22), '#ffd27a')
      for (let py = Math.round(hy + 4); py < Math.min(FEET - 2, hy + 22); py += 3) {
        g.set(Math.round(hx + (py % 2 ? 2 : 0)), py, '#e2803a')
      }
      g.rect(Math.round(hx - 2), Math.round(hy + 1), Math.round(hx + 4), Math.round(hy + 1), GOLD)
      break
    case 'staff':
      // The orb sits a little lower than other weapons' heads, so it stays in the frame when the hand is raised.
      shaft(head(24) + 3, '#7a4a28')
      blob(g, hx + 1.5, head(24) + 1, 2.4, 2.4, look.outfit === 'priestess' ? '#ff9a4a' : '#7ad0e8')
      break
    case 'scythe':
      shaft(head(26), '#4a3a30')
      part(g, [[hx + 2, head(26) - 1], [hx - 10, head(26) + 2], [hx - 13, head(26) + 6], [hx - 6, head(26) + 3], [hx + 2, head(26) + 2]], STEEL)
      break
    case 'wand': {
      const [wx, wy] = farHand
      g.line(wx - 1, wy, wx - 6, wy - 4, '#5a3a28')
      g.set(Math.round(wx - 7), Math.round(wy - 5), '#ffe080')
      break
    }
    case 'lantern':
      g.line(hx, hy + 2, hx, hy + 5, '#3a3030')
      part(g, [[hx - 2.5, hy + 5], [hx + 2.5, hy + 5], [hx + 2.5, hy + 11], [hx - 2.5, hy + 11]], '#ffd27a')
      g.rect(Math.round(hx - 3), Math.round(hy + 5), Math.round(hx + 3), Math.round(hy + 5), '#3a3030')
      g.rect(Math.round(hx - 3), Math.round(hy + 11), Math.round(hx + 3), Math.round(hy + 11), '#3a3030')
      break
    default:
      break
  }
}

/** The head, turned: the face toward the viewer's left, the back of the skull to the right. */
function paintHead(g: PixelGrid, look: Look, frame: Frame, face: Face): void {
  const { headX, headY, hx: HX, y: Y } = frame
  const { features, appearance } = look
  const race = appearance.race
  const skinShade = darker(look.skin, 0.3)
  const chin: P = [headX - HX(0.075), Y(0.235)]

  // Ears: a small human ear toward the back of the head, long and pointed for elves, swept back for orcs.
  if (race === 'elf' || race === 'orc') {
    const reach = race === 'elf' ? 0.15 : 0.12
    part(g, [[headX + HX(0.03), Y(0.13)], [headX + HX(reach), Y(race === 'elf' ? 0.06 : 0.09)], [headX + HX(0.06), Y(0.18)]], look.skin)
  }
  part(g, [...oval(headX, headY, HX(0.115), HX(0.12), Math.PI * 0.85, Math.PI * 2.15), [headX + HX(0.08), Y(0.18)], [headX + HX(0.04), Y(0.215)], [chin[0] + HX(0.02), chin[1]], chin, [headX - HX(0.105), Y(0.2)], [headX - HX(0.125), Y(0.165)], [headX - HX(0.115), Y(0.12)]], look.skin, 0.14, 0.78)
  if (features.missingEar) {
    g.line(headX + HX(0.04), Y(0.14), headX + HX(0.06), Y(0.17), darker(look.skin, 0.5))
  } else if (race !== 'elf' && race !== 'orc') {
    blob(g, headX + HX(0.05), Y(0.155), 1.5, 2.3, darker(look.skin, 0.08))
    g.set(Math.round(headX + HX(0.05)), Math.round(Y(0.155)), darker(look.skin, 0.35))
  }
  if (race === 'dragonborn') {
    // Scales across the cheek.
    for (const [dx, dy] of [[0.0, 0.18], [0.03, 0.195], [0.015, 0.21], [0.045, 0.17]]) {
      g.set(Math.round(headX + HX(dx)), Math.round(Y(dy)), darker(look.skin, 0.25))
    }
  }

  // The eyes.
  const eyeTop = Math.round(Y(0.125))
  const eyeRows = Math.round(Y(0.18)) - eyeTop
  const nearX = Math.round(headX - HX(0.05))
  const farX = Math.round(headX - HX(0.115))
  const expression = face.expression
  const pupil = darker(look.eyes, 0.72)
  const shut = face.blinking || SMILING.has(expression)
  if (shut) {
    // Closed: a curve of lash. Smiling eyes arc upward; a blink is a flat line.
    const arc = !face.blinking
    for (let col = -1; col <= 3; col++) {
      g.set(nearX + col, eyeTop + 2 + (arc && col >= 0 && col <= 2 ? -1 : 0), LINE)
    }
    g.rect(farX - 1, eyeTop + 2 - (arc ? 1 : 0), farX + 1, eyeTop + 2 - (arc ? 1 : 0), LINE)
  } else {
    const scared = expression === 'scared' || expression === 'surprised'
    const milky = features.blindEye
    const irisRows: string[][] = scared
      ? [[WHITE, WHITE, WHITE], [WHITE, pupil, WHITE], [WHITE, WHITE, WHITE], ['#e6e0ea', '#e6e0ea', '#e6e0ea']]
      : [[pupil, pupil, pupil], [darker(look.eyes, 0.3), WHITE, darker(look.eyes, 0.3)], [look.eyes, look.eyes, look.eyes], [lighter(look.eyes, 0.4), lighter(look.eyes, 0.4), lighter(look.eyes, 0.4)]]
    g.rect(nearX - 1, eyeTop, nearX + 3, eyeTop, LINE)
    g.set(nearX + 4, eyeTop - 1, LINE)
    irisRows.slice(0, eyeRows).forEach((colors, row) =>
      colors.forEach((color, col) => g.set(nearX + col, eyeTop + 1 + row, milky ? (row === 1 && col === 1 ? '#c4c8cc' : '#d4d8dc') : color)),
    )
    for (let row = 1; row < Math.min(eyeRows, 4); row++) {
      g.set(nearX + 3, eyeTop + 1 + row, row === 3 ? '#e6e0ea' : WHITE)
    }
    g.rect(farX - 1, eyeTop, farX + 1, eyeTop, LINE)
    irisRows.slice(0, eyeRows).forEach((colors, row) => {
      g.set(farX, eyeTop + 1 + row, row === 1 && !scared ? darker(look.eyes, 0.3) : colors[0])
      g.set(farX + 1, eyeTop + 1 + row, colors[2])
    })
    // Narrowed eyes: the lid drops over the top of the iris.
    if (expression === 'stern' || expression === 'angry' || expression === 'smirk' || features.worn) {
      g.rect(nearX - 1, eyeTop + 1, nearX + 3, eyeTop + 1, LINE)
      g.rect(farX - 1, eyeTop + 1, farX + 1, eyeTop + 1, LINE)
    }
    if (features.eyeBags) {
      g.rect(nearX, eyeTop + eyeRows + 1, nearX + 3, eyeTop + eyeRows + 1, darker(look.skin, 0.3))
    }
    if (face.gaze === 'back' && !scared) {
      // Glancing back over the shoulder: the irises slide to the back of each eye, the white to the front. A blind eye
      // doesn't move; the other one still glances.
      irisRows.slice(0, eyeRows).forEach((colors, row) => {
        if (!milky) {
          g.set(nearX, eyeTop + 1 + row, row === 3 ? '#e6e0ea' : row === 0 ? LINE : WHITE)
          colors.forEach((color, col) => g.set(nearX + 1 + col, eyeTop + 1 + row, color))
        }
        g.set(farX, eyeTop + 1 + row, row === 0 ? LINE : WHITE)
        g.set(farX + 1, eyeTop + 1 + row, colors[1] === WHITE ? colors[0] : colors[1])
      })
    } else if (face.gaze === 'down') {
      // Looking down: the lids drop, so the lash line sits a row lower over the eye.
      g.rect(nearX - 1, eyeTop, nearX + 3, eyeTop, darker(look.skin, 0.25))
      g.rect(farX - 1, eyeTop, farX + 1, eyeTop, darker(look.skin, 0.25))
      g.rect(nearX - 1, eyeTop + 1, nearX + 3, eyeTop + 1, LINE)
      g.rect(farX - 1, eyeTop + 1, farX + 1, eyeTop + 1, LINE)
    }
  }

  if (look.outfit === 'grandmother') {
    // Little round gold spectacles: a thin rim under and beside each eye, joined over the nose.
    const rim = '#e8c860'
    g.rect(nearX - 1, eyeTop + eyeRows + 1, nearX + 3, eyeTop + eyeRows + 1, rim)
    g.rect(nearX - 2, eyeTop + 1, nearX - 2, eyeTop + eyeRows, rim)
    g.rect(nearX + 4, eyeTop + 1, nearX + 4, eyeTop + eyeRows, rim)
    g.rect(farX - 1, eyeTop + eyeRows + 1, farX + 1, eyeTop + eyeRows + 1, rim)
    g.rect(farX + 2, eyeTop + 1, nearX - 3, eyeTop + 1, rim)
    g.line(nearX + 5, eyeTop + 1, headX + HX(0.05), Y(0.15), darker(rim, 0.3))
  }

  // Brows, which carry most of a mood: level, frowning toward the nose, or lifted.
  const browColor = look.hairStyle === 'bald' || look.hairStyle === 'hidden' ? skinShade : darker(look.hair, 0.2)
  const browRow = eyeTop - 2 + (features.weathered ? 1 : 0)
  const inward = (expression === 'angry' ? 2 : expression === 'stern' ? 1 : 0) - (expression === 'sad' || expression === 'crying' || expression === 'scared' ? 1 : 0)
  // Brows lift in surprise and fear, and when laughing, which shows even behind a moustache.
  const lifted = expression === 'surprised' || expression === 'scared' || expression === 'laughing' ? 1 : 0
  for (let col = 0; col <= 3; col++) {
    // The near brow's inner end (toward the nose, on the left) drops when frowning and lifts when sad.
    const slope = Math.round((inward * (3 - col)) / 3)
    g.set(nearX + col, browRow + slope - lifted, browColor)
  }
  g.rect(farX - 1, browRow + Math.round(inward / 2) - lifted, farX + 1, browRow + Math.round(inward / 2) - lifted, browColor)
  if (expression === 'smirk') {
    g.set(nearX + 3, browRow - 1, browColor)
  }
  if (features.weathered) {
    // Crow's feet at the back corner of the eye.
    g.set(nearX + 5, eyeTop + 1, skinShade)
    g.set(nearX + 5, eyeTop + 3, skinShade)
  }

  // The nose: one soft shadow inside the face, below the eyes.
  g.set(Math.round(headX - HX(0.085)), Math.round(Y(0.19)), darker(look.skin, 0.2))

  // The mouth, by mood.
  const mouthX = Math.round(headX - HX(0.1))
  const mouthY = Math.round(Y(0.212))
  const lip = mix(skinShade, '#b03050', 0.4)
  const mouthDark = '#4a2028'
  const open = face.talking
  switch (expression) {
    case 'happy':
    case 'blush':
      g.set(mouthX, mouthY - 1, lip)
      g.rect(mouthX + 1, mouthY, mouthX + 2, mouthY, lip)
      g.set(mouthX + 3, mouthY - 1, lip)
      break
    case 'laughing':
      g.rect(mouthX, mouthY - 1, mouthX + 3, mouthY - 1, mouthDark)
      g.rect(mouthX + 1, mouthY, mouthX + 2, mouthY, '#c04858')
      break
    case 'sad':
    case 'crying':
    case 'scared':
      g.set(mouthX, mouthY + 1, lip)
      g.rect(mouthX + 1, mouthY, mouthX + 2, mouthY, lip)
      g.set(mouthX + 3, mouthY + 1, lip)
      break
    case 'surprised':
      g.rect(mouthX + 1, mouthY - 1, mouthX + 2, mouthY + 1, mouthDark)
      break
    case 'angry':
      g.rect(mouthX, mouthY, mouthX + 3, mouthY, mouthDark)
      g.rect(mouthX + 1, mouthY + 1, mouthX + 2, mouthY + 1, '#f0e8e0')
      break
    case 'smirk':
      g.rect(mouthX, mouthY, mouthX + 2, mouthY, lip)
      g.set(mouthX + 3, mouthY - 1, lip)
      break
    default:
      g.rect(mouthX + 1, mouthY, mouthX + 2, mouthY, lip)
  }
  if (open && expression !== 'laughing' && expression !== 'surprised') {
    g.rect(mouthX + 1, mouthY, mouthX + 2, mouthY + 1, mouthDark)
  }
  if (expression === 'crying') {
    for (const row of [1, 2, 3]) {
      g.set(nearX + 1, eyeTop + eyeRows + row, '#9ad4f4')
    }
  }
  if (expression === 'blush') {
    g.rect(nearX - 1, Math.round(Y(0.19)), nearX + 3, Math.round(Y(0.19)), mix(look.skin, '#ff6080', 0.55))
  } else if (!features.weathered) {
    g.set(Math.round(headX - HX(0.01)), Math.round(Y(0.195)), mix(look.skin, '#ff8098', 0.4))
  }

  // Character details on the face.
  if (features.blindEye) {
    g.line(headX - HX(0.025), eyeTop - 3, headX + HX(0.005), Y(0.2), '#b05a50')
  }
  if (features.stubble) {
    for (const [dx, dy] of [[-0.08, 0.225], [-0.05, 0.228], [-0.02, 0.222], [0.01, 0.212], [-0.065, 0.235]]) {
      g.set(Math.round(headX + HX(dx)), Math.round(Y(dy)), darker(look.skin, 0.32))
    }
  }
  if (features.soot) {
    g.set(Math.round(headX - HX(0.0)), Math.round(Y(0.2)), '#5a5458')
    g.set(Math.round(headX + HX(0.015)), Math.round(Y(0.205)), '#5a5458')
  }
  if (look.outfit === 'healer') {
    for (const [dx, dy] of [[-0.06, 0.19], [-0.04, 0.195], [-0.1, 0.19], [0.0, 0.185]]) {
      g.set(Math.round(headX + HX(dx)), Math.round(Y(dy)), darker(look.skin, 0.35))
    }
  }
  if (features.warPaint) {
    for (const dx of [0, 2]) {
      g.rect(nearX + dx, Math.round(Y(0.185)), nearX + dx, Math.round(Y(0.21)), '#c02828')
    }
    g.rect(Math.round(headX + HX(0.005)), Math.round(Y(0.2)), Math.round(headX + HX(0.005)), Math.round(Y(0.225)), '#f0ece0')
  }
  if (race === 'orc') {
    // Tusks over the lip, and for the warlord a gold nose ring.
    g.rect(Math.round(headX - HX(0.07)), Math.round(Y(0.2)), Math.round(headX - HX(0.07)), Math.round(Y(0.215)), '#f4ecdc')
    if (look.outfit === 'warlord') {
      g.set(Math.round(headX - HX(0.125)), Math.round(Y(0.2)), GOLD)
    }
  }
  if (features.moustache) {
    part(g, [[headX - HX(0.12), Y(0.195)], [headX - HX(0.03), Y(0.195)], [headX - HX(0.02), Y(0.225)], [headX - HX(0.11), Y(0.215)]], colorOf(HAIR_COLORS, appearance.hairColor) === look.hair ? lighter(look.hair, 0.3) : look.hair)
  }
  if (features.pipe) {
    g.line(headX - HX(0.1), Y(0.215), headX - HX(0.17), Y(0.23), '#4a3020')
    g.rect(Math.round(headX - HX(0.2)), Math.round(Y(0.2)), Math.round(headX - HX(0.17)), Math.round(Y(0.235)), '#6a4028')
  }
  if (race === 'dwarf') {
    part(g, [[headX - HX(0.125), Y(0.19)], [headX + HX(0.06), Y(0.18)], [headX + HX(0.03), Y(0.3)], [headX - HX(0.06), Y(0.33)], [headX - HX(0.12), Y(0.27)]], look.hair)
  } else if (features.beard) {
    // A trimmed beard along the jaw and under the mouth, a shade darker than the hair so the face still reads above it.
    part(g, [[headX - HX(0.12), Y(0.234)], [headX - HX(0.03), Y(0.226)], [headX + HX(0.045), Y(0.18)], [headX + HX(0.01), Y(0.265)], [headX - HX(0.06), Y(0.285)], [headX - HX(0.11), Y(0.26)]], darker(look.hair, 0.15))
  }
}

/** Hair over the head, then hats, hoods, and anything worn in the hair. */
function paintHairAndHats(g: PixelGrid, look: Look, frame: Frame): void {
  const { headX, headY, hx: HX, y: Y, top } = frame
  const { appearance } = look
  const eyeTop = Math.round(Y(0.125))
  const style = look.hairStyle
  if (style !== 'bald' && style !== 'hidden') {
    if (style === 'mohawk') {
      // Shaved sides and a crest of hair running back over the crown.
      part(g, [[headX - HX(0.08), headY - HX(0.07)], [headX - HX(0.03), headY - HX(0.16)], [headX + HX(0.09), headY - HX(0.15)], [headX + HX(0.13), headY - HX(0.05)], [headX + HX(0.07), headY - HX(0.08)], [headX - HX(0.05), headY - HX(0.09)]], look.hair)
    } else {
      part(g, oval(headX + HX(0.01), headY - HX(0.005), HX(0.125), HX(0.125), Math.PI * 0.95, Math.PI * 2.1), look.hair, 0.2, 0.7)
      part(g, [[headX + HX(0.12), headY - 1], [headX + HX(0.135), Y(0.17)], [headX + HX(0.08), Y(0.19)], [headX + HX(0.07), headY]], look.hair)
      // The fringe: clumps over the brow, stopping above the eyes so it never hides them.
      const tips = style === 'short' || style === 'spiky' ? [0.125, 0.13, 0.11] : [0.12, 0.125, 0.115]
      tips.forEach((tip, index) => {
        const x0 = headX - HX(0.13) + index * HX(0.06)
        part(g, [[x0, headY - HX(0.04)], [x0 + HX(0.075), headY - HX(0.04)], [x0 + HX(0.01) - HX(0.015), Math.min(Y(tip), eyeTop - 2.5)]], look.hair)
      })
      part(g, [[headX + HX(0.02), headY - 1], [headX + HX(0.055), headY - 1], [headX + HX(0.045), Y(style === 'short' || style === 'spiky' || style === 'topknot' ? 0.17 : 0.22)], [headX + HX(0.02), Y(0.16)]], look.hair)
      if (style === 'spiky') {
        // Wild spikes standing up off the crown.
        for (const [dx, length] of [[-0.06, 0.07], [0.0, 0.09], [0.06, 0.08], [0.11, 0.06]]) {
          part(g, [[headX + HX(dx) - 2.5, top + 4], [headX + HX(dx) + 2.5, top + 4], [headX + HX(dx + 0.03), top + 4 - frame.T * length]], look.hair)
        }
      } else if (style === 'short' && appearance.hat === 'none') {
        // A stray lock sticking up from the crown.
        limb(g, [headX + HX(0.01), top + 1], [headX + HX(0.04), top - 2], 1.6, look.hair, 1)
      }
    }
    // A highlight across the crown.
    for (let px = Math.round(headX - HX(0.08)); px <= Math.round(headX + HX(0.03)); px++) {
      if (px % 3 !== 1 && style !== 'mohawk') {
        g.set(px, Math.round(top + 3 + Math.abs(px - headX + HX(0.02)) * 0.2), lighter(look.hair, 0.35))
      }
    }
  } else if (style === 'bald' && look.features.weathered) {
    // Grey tufts over the ears, and a shine on the scalp.
    blob(g, headX + HX(0.07), Y(0.14), 2.2, 3.4, look.hair)
  }
  if (style === 'bald') {
    g.rect(Math.round(headX - HX(0.05)), Math.round(top + 3), Math.round(headX - HX(0.02)), Math.round(top + 3), lighter(look.skin, 0.4))
  }
  if (style === 'topknot') {
    blob(g, headX + HX(0.03), top - 2, 4, 3.6, look.hair)
    g.rect(Math.round(headX + HX(0.01)), Math.round(top + 1), Math.round(headX + HX(0.05)), Math.round(top + 1), '#c83a3a')
    if (look.outfit === 'warlord') {
      limb(g, [headX + HX(0.05), top + 1], [headX + HX(0.12), top + 6], 1.8, '#c83a3a', 1.2)
    }
  }
  const race = appearance.race
  if ((race === 'tiefling' || race === 'dragonborn') && appearance.hat !== 'helm' && appearance.hat !== 'horned-helm') {
    // Horns: curling up for a tiefling, swept straight back for a dragonborn.
    const horn = race === 'tiefling' ? '#3a2a30' : '#d8c8a0'
    if (race === 'tiefling') {
      limb(g, [headX - HX(0.03), top + 3], [headX - HX(0.01), top - 4], 3, horn, 1.5)
      limb(g, [headX + HX(0.05), top + 3], [headX + HX(0.08), top - 3], 3, darker(horn, 0.2), 1.5)
    } else {
      limb(g, [headX + HX(0.04), top + 4], [headX + HX(0.2), top - 1], 3, horn, 1.2)
    }
  }
  if (look.hooded) {
    part(g, oval(headX + HX(0.015), headY - 1, HX(0.14), HX(0.14), Math.PI * 0.95, Math.PI * 2.1), hoodColor(look), 0.2, 0.7)
    g.line(headX - HX(0.125), headY - 2, headX + HX(0.15), headY - 1, look.outfit === 'bandit' ? '#d8b048' : darker(hoodColor(look), 0.4))
    castShadow(g, headX - HX(0.13), top + 9, headX + HX(0.1), top + 10, 0.35)
  }
  const scarf = SCARVES[look.outfit]
  if (scarf) {
    // A headscarf, bandana, or veil over the hair, knotted at the back.
    part(g, oval(headX + HX(0.015), headY - 1, HX(0.135), HX(0.135), Math.PI * 0.95, Math.PI * 2.05), scarf, 0.2, 0.7)
    g.line(headX - HX(0.12), headY - 3, headX + HX(0.14), headY - 2, darker(scarf, 0.35))
    if (look.outfit === 'priestess') {
      // A diadem of small bones, the god's ember at its centre.
      for (let index = 0; index < 4; index++) {
        g.rect(Math.round(headX - HX(0.1) + index * HX(0.06)), top + 4, Math.round(headX - HX(0.1) + index * HX(0.06)), top + 5, '#f4ecd0')
      }
      blob(g, headX - HX(0.04), top + 4.5, 1.3, 1.3, '#ff8a3a')
    } else {
      blob(g, headX + HX(0.14), headY + 2, 2.2, 2, scarf)
      limb(g, [headX + HX(0.15), headY + 3], [headX + HX(0.2), Y(0.2)], 1.6, darker(scarf, 0.15), 1)
      if (look.outfit === 'matron') {
        for (let px = Math.round(headX - HX(0.1)); px <= Math.round(headX + HX(0.12)); px += 3) {
          g.set(px, top + 4 + (px % 2), '#f0e0d0')
        }
      }
    }
  }
  if (look.outfit === 'bandit' || look.outfit === 'matron') {
    // A gold earring.
    g.rect(Math.round(headX + HX(0.05)), Math.round(Y(0.19)), Math.round(headX + HX(0.05)), Math.round(Y(0.205)), '#e8c048')
  }
  if (look.outfit === 'healer') {
    // A pink headband, and a flower tucked behind the ear.
    g.line(headX - HX(0.11), top + 6, headX + HX(0.12), top + 4, '#e86a8a')
    blob(g, headX + HX(0.07), Y(0.13), 1.6, 1.6, '#f4f0a0')
    g.set(Math.round(headX + HX(0.07)), Math.round(Y(0.13)), '#e8a030')
  }
  paintHat(g, look, frame)
}

function paintHat(g: PixelGrid, look: Look, frame: Frame): void {
  const { headX, headY, hx: HX, y: Y, top } = frame
  const hat = look.outfit === 'witch' ? 'witch' : look.appearance.hat
  const brimY = top + 6
  switch (hat) {
    case 'witch':
    case 'pointed': {
      const color = hat === 'witch' ? '#4a4460' : look.cloth
      part(g, oval(headX, brimY, HX(0.22), 2.4), color)
      part(g, [[headX - HX(0.1), brimY], [headX + HX(0.11), brimY], [headX + HX(0.08), brimY - 11], [headX + HX(0.2), brimY - 17], [headX - HX(0.01), brimY - 12]], color)
      g.rect(Math.round(headX - HX(0.1)), Math.round(brimY - 2), Math.round(headX + HX(0.11)), Math.round(brimY - 1), hat === 'witch' ? '#e2803a' : GOLD)
      if (hat === 'witch') {
        // A moth pinned to the band, and a patch on the crown.
        const mothX = Math.round(headX + HX(0.04))
        g.set(mothX, Math.round(brimY - 2), '#f0e4c8')
        g.set(mothX - 1, Math.round(brimY - 3), '#f0e4c8')
        g.set(mothX + 1, Math.round(brimY - 3), '#f0e4c8')
        g.rect(Math.round(headX + HX(0.04)), Math.round(brimY - 10), Math.round(headX + HX(0.07)), Math.round(brimY - 8), '#6a5a7a')
      } else {
        g.set(Math.round(headX + HX(0.03)), Math.round(brimY - 7), '#ffe080')
      }
      castShadow(g, headX - HX(0.13), brimY + 1, headX + HX(0.1), brimY + 2, 0.35)
      break
    }
    case 'helm':
    case 'horned-helm': {
      // A great helm covers the whole head, with a dark slit for the eyes; the horned helm leaves the face bare.
      const metal = '#a8b0bc'
      if (hat === 'helm') {
        part(g, [...oval(headX, headY, HX(0.13), HX(0.135), Math.PI, Math.PI * 2), [headX + HX(0.13), Y(0.22)], [headX - HX(0.13), Y(0.22)]], metal)
        g.rect(Math.round(headX - HX(0.13)), Math.round(Y(0.14)), Math.round(headX + HX(0.0)), Math.round(Y(0.15)), '#1a1420')
        g.line(headX - HX(0.06), Y(0.16), headX - HX(0.06), Y(0.21), darker(metal, 0.4))
      } else {
        part(g, oval(headX + HX(0.01), headY - 1, HX(0.13), HX(0.13), Math.PI * 0.95, Math.PI * 2.1), metal, 0.2, 0.7)
        g.line(headX - HX(0.125), headY - 2, headX + HX(0.14), headY - 1, darker(metal, 0.4))
        limb(g, [headX - HX(0.08), top + 4], [headX - HX(0.16), top - 6], 3, '#efe2c8', 1.2)
        limb(g, [headX + HX(0.08), top + 4], [headX + HX(0.16), top - 5], 3, '#cdbd98', 1.2)
      }
      break
    }
    case 'crown':
    case 'ember-crown': {
      // A band round the brow with points: dark thorns, or gold with flames at the tips.
      const band = hat === 'crown' && look.outfit !== 'baron' ? '#4a3a30' : GOLD
      g.line(headX - HX(0.12), top + 5, headX + HX(0.12), top + 4, band)
      g.line(headX - HX(0.12), top + 6, headX + HX(0.12), top + 5, darker(band, 0.3))
      for (let index = 0; index < 5; index++) {
        const px = Math.round(headX - HX(0.1) + index * HX(0.05))
        g.rect(px, top + 2, px, top + 4, band)
        if (hat === 'ember-crown') {
          g.set(px, top + 1, index % 2 ? '#ffd27a' : '#e2803a')
        }
      }
      break
    }
    case 'plague-mask': {
      // A long bone-white beak over the face, with a round dark lens for the eye.
      part(g, [[headX - HX(0.12), Y(0.12)], [headX + HX(0.02), Y(0.11)], [headX + HX(0.03), Y(0.22)], [headX - HX(0.08), Y(0.21)], [headX - HX(0.24), Y(0.22)]], '#e8e0cc')
      blob(g, headX - HX(0.05), Y(0.145), 2, 2, '#2a3a40')
      g.set(Math.round(headX - HX(0.055)), Math.round(Y(0.14)), '#a0d0e0')
      part(g, oval(headX + HX(0.01), headY - 1, HX(0.13), HX(0.13), Math.PI * 0.95, Math.PI * 2.1), '#3a3430', 0.2, 0.7)
      break
    }
    default:
      break
  }
}
