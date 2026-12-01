import { EYE_COLORS, HAIR_COLORS, OUTFIT_COLORS, SKIN_TONES, colorOf, visibleHairStyle, type Appearance } from './hero'
import {
  BODY_TOP,
  FEET,
  HIPS,
  costumeArms,
  hasLongSkirt,
  paintCostume,
  paintCostumeBehind,
  paintCostumeFace,
  paintCostumeHead,
  paintCostumeOverArms,
  paintTallHat,
  topRow,
  type Costume,
  type Stance,
} from './costumes'
import { refineFigure } from './figureDetail'
import { PixelGrid, litFromLeft, ramp, shade, type Ramp } from './pixel'

type Point = readonly [number, number]

const STEEL: Ramp = { light: '#eef3f8', base: '#b4c0cf', dark: '#7c889a' }
const BLACK_STEEL: Ramp = { light: '#5d5d66', base: '#2c2c33', dark: '#151519' }
const BONE: Ramp = { light: '#efe6d0', base: '#d8ccb0', dark: '#a69a7c' }
const LEATHER: Ramp = { light: '#6a5a48', base: '#4a3f33', dark: '#2e261e' }
const HAT_FELT: Ramp = { light: '#7a5aa8', base: '#4a347a', dark: '#2c1f4a' }
const ORB: Ramp = { light: '#d4b0ff', base: '#a070e0', dark: '#6a3aa8' }
const GOLD = '#e8b33a'
const GOLD_DARK = '#a87a1e'
const WOOD = '#7a4a28'
const WOOD_DARK = '#4e2e18'
const BLOOD = '#c0392b'
const LASH = '#2a1630'
const WHITE = '#ffffff'
const LIPS = '#c4566a'
const BLUSH = '#ff9fb0'
const SLIT = '#0a0a0c'
const EMBER = '#e2803a'
const FLAME_CORE = '#ffd27a'
const GLOW = '#fff1c4'
const STAR = '#f4d78a'

/** The middle of the face; the portrait is drawn symmetrically around it. */
const MID = 15.5

const tones = (colors: Ramp) => [colors.light, colors.base, colors.dark]

/** The eyes: a lash line, a three-tone iris, and white highlights. `left` is the eye's leftmost column. */
function paintEye(grid: PixelGrid, left: number, mirrored: boolean, iris: Ramp, brow: string): void {
  const inner = mirrored ? left : left + 1
  const outer = mirrored ? left + 3 : left
  grid.rect(left, 13, left + 3, 13, LASH)
  grid.set(mirrored ? left + 4 : left - 1, 12, LASH)
  grid.rect(inner, 14, inner + 2, 14, iris.dark)
  grid.rect(inner, 15, inner + 2, 15, iris.base)
  grid.rect(inner, 16, inner + 2, 16, iris.light)
  grid.set(outer, 15, WHITE)
  grid.set(outer, 16, WHITE)
  grid.set(mirrored ? left + 1 : left + 2, 14, WHITE)
  grid.rect(inner, 11, inner + 2, 11, brow)
}

function paintBehind(grid: PixelGrid, appearance: Appearance, hair: Ramp, cloth: Ramp): void {
  if (appearance.outfit === 'cloak' && appearance.hat === 'none') {
    grid.ellipse(MID, 12, 10, 10.5, cloth.dark)
  }
  const style = visibleHairStyle(appearance)
  if (style && style !== 'bald' && style !== 'mohawk') {
    grid.ellipse(MID, 12, 9, 9.5, hair.dark)
  }
  if (style === 'long') {
    grid.rect(7, 12, 24, 25, (x, y) => (y > 23 && (x + y) % 2 ? null : x < 11 ? hair.base : hair.dark))
  }
}

/** Which way a head is seen from; the older figures only ever face front, so the back is never drawn. */
export type Facing = 'front' | 'back'

function browColor(appearance: Appearance, skin: Ramp, hair: Ramp): string {
  return appearance.hairStyle === 'bald' || appearance.hairStyle === 'mohawk' ? skin.dark : hair.dark
}

function paintFace(grid: PixelGrid, appearance: Appearance, skin: Ramp, hair: Ramp, iris: Ramp): void {
  grid.rect(14, 19, 17, 22, (x) => (x > 15 ? skin.dark : skin.base))
  const shading = litFromLeft(skin, MID, 6.4)
  grid.ellipse(MID, 13.5, 6.4, 6.6, (x, y) => (y > 15 ? null : shading(x, y)))
  grid.polygon(
    [
      [9.1, 14.5],
      [21.9, 14.5],
      [19, 19.5],
      [15.5, 21.5],
      [12, 19.5],
    ] as Point[],
    shading,
  )
  const brow = browColor(appearance, skin, hair)
  paintEye(grid, 10, false, iris, brow)
  paintEye(grid, 18, true, iris, brow)
  grid.set(16, 17, skin.dark)
  grid.rect(15, 19, 16, 19, LIPS)
  for (const x of [11, 12, 19, 20]) {
    grid.set(x, 18, BLUSH)
  }
}

/** Spiky anime bangs that fall between the eyes. */
const BANGS: Point[][] = [
  [[8, 8], [7.5, 15], [11, 9]],
  [[10, 9], [11.5, 14], [13.5, 9]],
  [[13, 9], [15, 13.5], [17, 9]],
  [[16.5, 9], [19, 14], [20.5, 9]],
  [[19.5, 9], [22.5, 16], [23.5, 8]],
]

/** The shine band across the top of the hair. */
const SHINE: Point[] = [[11, 5], [12, 5], [13, 4], [14, 4], [15, 4], [16, 4], [17, 4], [18, 5], [19, 5]]

function paintHair(grid: PixelGrid, appearance: Appearance, hair: Ramp, skin: Ramp, cloth: Ramp): void {
  const shading = litFromLeft(hair, MID, 7.5)
  const capAndBangs = (sideLength: number) => {
    grid.ellipse(MID, 9, 7.6, 5.6, (x, y) => (y <= 9 ? shading(x, y) : null))
    for (const bang of BANGS) {
      grid.polygon(bang, shading)
    }
    grid.rect(8, 10, 9, sideLength, hair.base)
    grid.rect(22, 10, 23, sideLength, hair.dark)
    for (const [x, y] of SHINE) {
      grid.set(x, y, hair.light)
    }
  }

  switch (visibleHairStyle(appearance)) {
    case 'short':
      capAndBangs(17)
      break
    case 'long':
      capAndBangs(24)
      break
    case 'spiky':
      for (const spike of [
        [[11, 4], [9, 0], [15, 3]],
        [[16, 3], [21, 0], [20, 5]],
        [[13, 4], [15.5, -1], [18, 4]],
      ] as const) {
        grid.polygon(spike, shading)
      }
      capAndBangs(19)
      break
    case 'topknot':
      grid.ellipse(MID, 3, 2.8, 2.6, shading)
      capAndBangs(16)
      grid.rect(14, 5, 17, 5, BLOOD)
      break
    case 'mohawk':
      grid.rect(10, 8, 21, 9, (x) => ((x + 1) % 2 ? skin.dark : skin.base))
      grid.rect(14, 1, 17, 10, (x) => (x === 14 ? hair.light : x === 17 ? hair.dark : hair.base))
      grid.set(14, 0, hair.base)
      grid.set(16, 0, hair.base)
      break
    case 'bald':
      grid.rect(12, 8, 13, 8, skin.light)
      break
  }

  if (appearance.outfit === 'cloak' && appearance.hat === 'none') {
    // The hood drapes over the top of the head.
    grid.ellipse(MID, 9, 9, 6.5, (x, y) => (y <= 6 ? litFromLeft(cloth, MID, 9)(x, y) : null))
  }
}

function paintHat(grid: PixelGrid, appearance: Appearance, iris: Ramp, facing: Facing): void {
  const front = facing === 'front'
  switch (appearance.hat) {
    case 'pointed':
      grid.polygon(
        [
          [8, 8.5],
          [23, 8.5],
          [19, 1],
          [17, -1],
        ],
        litFromLeft(HAT_FELT, MID, 7),
      )
      grid.set(20, 0, HAT_FELT.base)
      grid.set(21, 1, HAT_FELT.dark)
      grid.rect(9, 7, 22, 7, GOLD)
      grid.set(12, 7, GLOW)
      grid.rect(4, 8, 27, 9, (_x, y) => (y === 8 ? HAT_FELT.base : HAT_FELT.dark))
      grid.set(17, 3, STAR)
      break
    case 'helm':
      grid.ellipse(MID, 13, 7.2, 8.6, litFromLeft(STEEL, MID, 7.2))
      grid.rect(15, 5, 16, 13, STEEL.light)
      if (front) {
        grid.rect(9, 15, 22, 15, SLIT)
        grid.set(12, 15, iris.base)
        grid.set(19, 15, iris.base)
        for (const [x, y] of [[18, 18], [20, 18], [18, 20], [20, 20]] as const) {
          grid.set(x, y, SLIT)
        }
      } else {
        for (const [x, y] of [[10, 13], [21, 13], [12, 19], [19, 19]] as const) {
          grid.set(x, y, STEEL.dark)
        }
      }
      grid.set(11, 8, WHITE)
      break
    case 'crown':
      grid.rect(9, 6, 22, 7, litFromLeft({ light: '#ffe08a', base: GOLD, dark: GOLD_DARK }, MID, 6.5))
      for (const x of [9, 12, 15, 16, 19, 22]) {
        grid.rect(x, x === 15 || x === 16 ? 2 : 3, x, 5, GOLD)
      }
      if (front) {
        grid.rect(15, 6, 16, 6, BLOOD)
      }
      break
    case 'plague-mask':
      if (!front) {
        // From behind, only the mask's strap shows under the hat.
        grid.rect(8, 14, 23, 14, LEATHER.dark)
        grid.rect(5, 7, 26, 7, '#1d1a16')
        grid.rect(9, 2, 22, 6, (x) => (x < 12 ? '#3a342c' : '#1d1a16'))
        grid.rect(9, 6, 22, 6, '#4d1a16')
        break
      }
      grid.ellipse(MID, 14.5, 6.6, 3.6, litFromLeft(LEATHER, MID, 6.6))
      grid.polygon(
        [
          [12.5, 16],
          [18.5, 16],
          [16.5, 25],
          [15.5, 26],
        ],
        litFromLeft(LEATHER, MID, 3),
      )
      for (const left of [11, 18]) {
        grid.rect(left, 13, left + 2, 15, '#1c2a24')
        grid.set(left, 13, '#7fa898')
      }
      grid.rect(5, 7, 26, 7, '#1d1a16')
      grid.rect(9, 2, 22, 6, (x) => (x < 12 ? '#3a342c' : '#1d1a16'))
      grid.rect(9, 6, 22, 6, '#4d1a16')
      break
    case 'horned-helm': {
      const horn: Point[] = [
        [10, 7],
        [7, 4],
        [4, 0],
        [3, -2],
        [5, 2],
        [7, 6],
        [9, 9],
      ]
      grid.polygon(horn, (_x, y) => (y < 3 ? BONE.light : BONE.base))
      grid.polygon(
        horn.map(([x, y]) => [2 * MID - x, y] as const),
        (_x, y) => (y < 3 ? BONE.base : BONE.dark),
      )
      grid.ellipse(MID, 9, 7.8, 5.8, (x, y) => (y <= 9 ? litFromLeft(STEEL, MID, 7.8)(x, y) : null))
      grid.rect(8, 9, 9, 17, STEEL.base)
      grid.rect(22, 9, 23, 17, STEEL.dark)
      if (front) {
        grid.rect(15, 8, 16, 15, STEEL.dark)
      }
      grid.set(10, 5, WHITE)
      break
    }
    case 'ember-crown':
      for (const flame of [
        [[8.5, 6], [10, 0], [11.5, 6]],
        [[11.5, 6], [14, -2], [16, 6]],
        [[15, 6], [17.5, -1], [19.5, 6]],
        [[19.5, 6], [21.5, 1], [23, 6]],
      ] as const) {
        grid.polygon(flame, EMBER)
      }
      grid.rect(13, 1, 14, 5, FLAME_CORE)
      grid.rect(17, 2, 17, 5, FLAME_CORE)
      grid.rect(10, 3, 10, 5, FLAME_CORE)
      grid.rect(9, 6, 22, 7, litFromLeft({ light: '#ffe08a', base: GOLD, dark: GOLD_DARK }, MID, 6.5))
      if (front) {
        grid.rect(15, 6, 16, 6, '#ffb347')
      }
      break
  }
}

const HORN: Ramp = { light: '#f0e6cc', base: '#cdbd98', dark: '#8f7f62' }
const TIEFLING_HORN: Ramp = { light: '#8a6a90', base: '#5a3e62', dark: '#36243c' }
const TUSK = '#f4ecdc'

/** Paints a shape on the left of the face and its mirror image on the right. */
function pair(grid: PixelGrid, points: readonly Point[], tones: Ramp): void {
  grid.polygon(points, (_x, y) => (y < Math.min(...points.map(([, py]) => py)) + 2 ? tones.light : tones.base))
  grid.polygon(
    points.map(([x, y]) => [2 * MID - x, y] as const),
    tones.dark,
  )
}

/** A dwarf's beard; from behind, only the sides poke out past the jaw. */
function paintBeard(grid: PixelGrid, hair: Ramp, facing: Facing): void {
  if (facing === 'back') {
    grid.rect(8, 17, 9, 19, hair.base)
    grid.rect(22, 17, 23, 19, hair.dark)
    return
  }
  grid.polygon(
    [
      [9.5, 16],
      [21.5, 16],
      [20, 22],
      [15.5, 26.5],
      [11, 22],
    ],
    litFromLeft(hair, MID, 6),
  )
  grid.rect(13, 18, 18, 18, hair.base)
  grid.line(13, 21, 15, 25, hair.dark)
  grid.line(18, 21, 16, 25, hair.dark)
}

/** What makes each race look like itself: ears, horns, tusks, beards, and scales. Drawn over the hair and under any hat. */
function paintRaceFeatures(grid: PixelGrid, appearance: Appearance, skin: Ramp, hair: Ramp, iris: Ramp, facing: Facing): void {
  const front = facing === 'front'
  switch (appearance.race) {
    case 'elf':
      pair(
        grid,
        [
          [9.5, 12.5],
          [3.5, 8],
          [5, 11],
          [9.5, 16],
        ],
        skin,
      )
      grid.set(6, 10, skin.dark)
      grid.set(25, 10, skin.dark)
      break
    case 'orc':
      pair(
        grid,
        [
          [9.5, 12.5],
          [6.5, 10.5],
          [9.5, 15.5],
        ],
        skin,
      )
      if (front) {
        // A heavy brow and tusks rising beside the mouth.
        grid.rect(10, 12, 13, 12, skin.dark)
        grid.rect(18, 12, 21, 12, skin.dark)
        for (const x of [14, 17]) {
          grid.rect(x, 18, x, 19, TUSK)
        }
      }
      break
    case 'dwarf':
      paintBeard(grid, hair, facing)
      break
    case 'dragonborn':
      pair(
        grid,
        [
          [10.5, 8],
          [8.5, 2],
          [7, -0.5],
          [9.5, 3],
          [12, 7.5],
        ],
        HORN,
      )
      if (front) {
        for (const [x, y] of [[12, 9], [14, 8], [17, 8], [19, 9], [10, 16], [21, 16], [11, 17], [20, 17]] as const) {
          grid.recolor(x, y, skin.dark, [skin.light, skin.base, skin.dark])
        }
        // Nostrils instead of a nose, and slit pupils.
        grid.set(15, 17, skin.dark)
        grid.set(16, 17, skin.dark)
        for (const x of [12, 19]) {
          grid.rect(x, 14, x, 16, iris.dark)
        }
      } else {
        for (const [x, y] of [[14, 20], [17, 21], [15, 22]] as const) {
          grid.set(x, y, shade(skin.dark, -0.2))
        }
      }
      break
    case 'tiefling':
      pair(
        grid,
        [
          [11.5, 7.5],
          [10.5, 3.5],
          [8, 0.5],
          [6, 2],
          [8, 2.2],
          [9.5, 4.5],
          [10, 7.5],
        ],
        TIEFLING_HORN,
      )
      pair(
        grid,
        [
          [9.5, 12.5],
          [6.5, 10.5],
          [9.5, 15.5],
        ],
        skin,
      )
      break
  }
}

/** A great helm covers the face, but a dwarf's beard spills out from under it. */
function beardOverHelm(grid: PixelGrid, appearance: Appearance, hair: Ramp, facing: Facing): void {
  if (appearance.race === 'dwarf' && appearance.hat === 'helm') {
    paintBeard(grid, hair, facing)
  }
}

function heroPalette(appearance: Appearance) {
  const irisBase = colorOf(EYE_COLORS, appearance.eyes)
  return {
    skin: ramp(colorOf(SKIN_TONES, appearance.skin), 0.18, 0.3),
    hair: ramp(colorOf(HAIR_COLORS, appearance.hairColor), 0.3, 0.4),
    cloth: ramp(colorOf(OUTFIT_COLORS, appearance.outfitColor), 0.3, 0.45),
    iris: { light: shade(irisBase, 0.45), base: irisBase, dark: shade(irisBase, -0.45) },
  }
}

// ── Full-body figures for story scenes ──────────────────────────────────────

/** Story figures are the same anime head on a short chibi body, 32 pixels wide and 46 tall. */
export const FIGURE_WIDTH = 32
/** Empty rows above the head, for tall hats. */
export const FIGURE_HEADROOM = 6
export const FIGURE_HEIGHT = FIGURE_HEADROOM + FEET + 2
/** The figure is painted in the portrait's coordinates first, on a grid this tall, then moved down under the headroom. */
const WORK_HEIGHT = FEET + 2

/** What a character is doing with their body while they speak, or while they listen. */
export type Pose =
  | 'stand'
  | 'talk'
  | 'point'
  | 'arms-crossed'
  | 'hand-on-hilt'
  | 'think'
  | 'shrug'
  | 'fist'
  | 'hand-on-heart'
  | 'bound'
  | 'kneel'
  | 'cheer'
  | 'despair'
  | 'offer'
  | 'salute'
  | 'recoil'
  | 'stand-relaxed'
  | 'stand-hips'
  | 'stand-easy'

export const POSES: readonly Pose[] = [
  'stand',
  'talk',
  'point',
  'arms-crossed',
  'hand-on-hilt',
  'think',
  'shrug',
  'fist',
  'hand-on-heart',
  'bound',
  'kneel',
  'cheer',
  'despair',
  'offer',
  'salute',
  'recoil',
  'stand-relaxed',
  'stand-hips',
  'stand-easy',
]

/** An arm as shoulder, elbow, and hand, on the viewer's left and right. */
type Arm = readonly [Point, Point, Point]

const LEFT_SHOULDER: Point = [9, 23]
const RIGHT_SHOULDER: Point = [21, 23]
const LEFT_DOWN: Arm = [LEFT_SHOULDER, [9, 26], [9, 30]]
const RIGHT_DOWN: Arm = [RIGHT_SHOULDER, [21, 26], [21, 30]]

const ARMS: Record<Pose, readonly [Arm, Arm]> = {
  stand: [LEFT_DOWN, RIGHT_DOWN],
  talk: [LEFT_DOWN, [RIGHT_SHOULDER, [25, 25], [25, 20]]],
  point: [LEFT_DOWN, [RIGHT_SHOULDER, [25, 24], [29, 23]]],
  'arms-crossed': [
    [LEFT_SHOULDER, [8, 27], [18, 27]],
    [RIGHT_SHOULDER, [22, 27], [12, 26]],
  ],
  'hand-on-hilt': [LEFT_DOWN, [RIGHT_SHOULDER, [24, 27], [21, 30]]],
  think: [
    [LEFT_SHOULDER, [8, 28], [16, 28]],
    [RIGHT_SHOULDER, [22, 26], [18, 20]],
  ],
  shrug: [
    [LEFT_SHOULDER, [5, 26], [3, 22]],
    [RIGHT_SHOULDER, [25, 26], [27, 22]],
  ],
  fist: [LEFT_DOWN, [RIGHT_SHOULDER, [26, 22], [25, 16]]],
  'hand-on-heart': [LEFT_DOWN, [RIGHT_SHOULDER, [22, 27], [17, 25]]],
  bound: [
    [LEFT_SHOULDER, [9, 27], [14, 29]],
    [RIGHT_SHOULDER, [21, 27], [17, 29]],
  ],
  // Down on one knee, a hand resting on the raised one.
  kneel: [LEFT_DOWN, [RIGHT_SHOULDER, [24, 26], [23, 29]]],
  cheer: [
    [LEFT_SHOULDER, [5, 19], [4, 13]],
    [RIGHT_SHOULDER, [25, 19], [26, 13]],
  ],
  // Face buried in both hands.
  despair: [
    [LEFT_SHOULDER, [8, 20], [11, 15]],
    [RIGHT_SHOULDER, [22, 20], [19, 15]],
  ],
  offer: [LEFT_DOWN, [RIGHT_SHOULDER, [26, 26], [29, 25]]],
  salute: [LEFT_DOWN, [RIGHT_SHOULDER, [26, 19], [21, 11]]],
  // Weight on one leg, a hand resting on the hip.
  'stand-relaxed': [LEFT_DOWN, [RIGHT_SHOULDER, [24, 26], [22, 29]]],
  // Feet planted apart, both hands on the hips, elbows out.
  'stand-hips': [
    [LEFT_SHOULDER, [6, 26], [10, 29]],
    [RIGHT_SHOULDER, [24, 26], [20, 29]],
  ],
  // Feet a little apart, one arm loose, the other bent easily across the body.
  'stand-easy': [LEFT_DOWN, [RIGHT_SHOULDER, [22, 27], [15, 28]]],
  // Flinching back: one forearm up to shield the face, the other arm flung out behind.
  recoil: [
    [LEFT_SHOULDER, [5, 26], [2, 29]],
    [RIGHT_SHOULDER, [25, 21], [22, 14]],
  ],
}

/** How each pose stands on its feet, where it isn't simply with the feet together. */
const STANCES: Partial<Record<Pose, Stance>> = {
  'stand-relaxed': 'weight-shift',
  'stand-hips': 'wide',
  'stand-easy': 'apart',
}

/** How far a kneeling figure sinks, in pixels. */
const KNEEL_DROP = 4

/** Where a figure's hand is in a pose, on the viewer's left or right, in the finished figure. */
export function handPosition(pose: Pose, side: 'left' | 'right'): Point {
  const [x, y] = ARMS[pose][side === 'left' ? 0 : 1][2]
  return [x, y + FIGURE_HEADROOM]
}

/** A broad character's arms sit one pixel further out and are a pixel thicker. */
function armsFor(pose: Pose, broad: boolean): readonly [Arm, Arm] {
  const [left, right] = ARMS[pose]
  if (!broad) {
    return [left, right]
  }
  const widen = (arm: Arm, by: number): Arm => [[arm[0][0] + by, arm[0][1]], arm[1], arm[2]]
  return [widen(left, -1), widen(right, 1)]
}

/** A limb `thickness` pixels thick along a path, lit on its left edge and shaded on its right. */
function limb(grid: PixelGrid, points: readonly Point[], sleeve: Ramp, thickness: number): void {
  for (let index = 1; index < points.length; index++) {
    const [x0, y0] = points[index - 1]
    const [x1, y1] = points[index]
    const flat = Math.abs(x1 - x0) > Math.abs(y1 - y0)
    for (let offset = 0; offset < thickness; offset++) {
      const tone = offset === 0 ? sleeve.light : offset === thickness - 1 ? sleeve.dark : sleeve.base
      grid.line(x0 + (flat ? 0 : offset), y0 + (flat ? offset : 0), x1 + (flat ? 0 : offset), y1 + (flat ? offset : 0), tone)
    }
  }
}

/** Which costume each of the hero's outfits becomes on a story figure. */
const OUTFIT_COSTUMES: Record<Appearance['outfit'], Costume> = {
  armor: 'knight',
  robe: 'mage',
  cloak: 'ranger',
  'black-plate': 'dark-knight',
}

/** What the figure carries: in the hanging left hand, or at the hip when the pose rests a hand on the hilt. */
function figureItem(grid: PixelGrid, appearance: Appearance, pose: Pose, hand: Point): void {
  const swordLike = appearance.heldItem === 'sword' || appearance.heldItem === 'flame-sword'
  if (pose === 'hand-on-hilt') {
    // A sword at the hip, the hand on its hilt.
    grid.line(22, 31, 25, FEET - 1, LEATHER.dark)
    grid.line(23, 31, 26, FEET - 1, LEATHER.base)
    grid.rect(19, 30, 23, 30, GOLD)
    grid.rect(21, 28, 21, 29, '#3a2416')
  }
  const [downX, downY] = LEFT_DOWN[2]
  if (hand[0] !== downX || hand[1] !== downY || (swordLike && pose === 'hand-on-hilt')) {
    return
  }
  const [x, y] = hand
  switch (appearance.heldItem) {
    case 'sword':
    case 'flame-sword': {
      const fire = appearance.heldItem === 'flame-sword'
      grid.rect(x - 1, y + 2, x + 2, y + 2, fire ? BLACK_STEEL.base : GOLD)
      grid.rect(x, y + 3, x, FEET - 1, (_px, py) => (fire ? (py > y + 6 ? GLOW : py > y + 4 ? '#ffb347' : EMBER) : STEEL.light))
      grid.rect(x + 1, y + 3, x + 1, FEET - 2, fire ? EMBER : STEEL.base)
      break
    }
    case 'staff':
      grid.rect(x - 1, 10, x - 1, FEET, (_px, py) => (py % 3 ? WOOD : WOOD_DARK))
      grid.ellipse(x - 1, 8, 2.6, 2.6, (px) => (px < x - 1 ? ORB.light : ORB.base))
      break
    case 'wand':
      grid.line(x, y + 1, x + 3, y + 6, WOOD)
      grid.set(x + 3, y + 7, GLOW)
      break
    case 'lantern':
      grid.rect(x, y + 2, x, y + 2, '#3a3226')
      grid.rect(x - 2, y + 3, x + 2, y + 7, '#5a4520')
      grid.rect(x - 1, y + 4, x + 1, y + 6, '#ffc56b')
      break
    case 'scythe':
      grid.rect(x - 1, 8, x - 1, FEET, WOOD)
      grid.polygon([[x - 1, 7], [x - 1, 10], [x - 8, 12], [x - 12, 17], [x - 9, 11], [x - 5, 8]], (_px, py) => (py < 10 ? STEEL.light : STEEL.base))
      break
  }
}

/** What sets a story character apart from a hero built in the creator: age, scars, and the things they carry. */
export interface CharacterFeatures {
  /** An older face: narrowed eyes under heavy brows, crow's feet, and no rosy cheeks. */
  weathered?: boolean
  /** An eye on the viewer's right, blinded and scarred. */
  blindEye?: boolean
  moustache?: boolean
  stubble?: boolean
  /** A short clay pipe, always in the mouth. */
  pipe?: boolean
  /** The ear on the viewer's left is gone; only a ragged scar remains. */
  missingEar?: boolean
  /** Dark rings of sleepless nights under the eyes. */
  eyeBags?: boolean
  /** Hollow cheeks and heavy, half-closed lids: someone who has stopped expecting much. */
  worn?: boolean
  /** A bandage wound round the forearm on the viewer's left. */
  bandage?: boolean
  /** Patches sewn over the clothes. */
  patched?: boolean
  /** Wider shoulders and a heavier frame. */
  broad?: boolean
  /** A little carved wooden bird hanging from the belt on a cord. */
  carving?: boolean
  /** A full beard, in the hair colour, over the chin and chest. */
  beard?: boolean
  /** Smudges of soot on the cheek and the robe. */
  soot?: boolean
  /** Red stripes of war paint across the cheeks. */
  warPaint?: boolean
  /** A great axe slung over the shoulder, its head beside the face. */
  greatAxe?: boolean
  /** What they wear from the neck down. A hero's costume comes from their outfit instead. */
  costume?: Costume
}

const SCAR = '#9a5048'
const MILKY_EYE = '#d4d8dc'
const WEATHERED_PUPIL = '#4a3a30'
const CLAY = { light: '#efe2c8', base: '#cdbd98', dark: '#8f7f62' }
const BANDAGE = ['#e8e0d0', '#c8c0b0']

function paintFeatures(grid: PixelGrid, features: CharacterFeatures, skin: Ramp, hair: Ramp, sleeve: Ramp, leftHand: Point): void {
  const face = [skin.light, skin.base, skin.dark]
  if (features.weathered) {
    for (const left of [10, 18]) {
      // Narrow, steady eyes under one bushy brow, instead of wide anime ones
      grid.rect(left - 1, 11, left + 4, 16, skin.base)
      grid.rect(left - 1, 12, left + 4, 12, hair.base)
      grid.rect(left, 14, left + 3, 14, skin.dark)
      grid.rect(left, 15, left + 3, 15, LASH)
      grid.set(left + (left < MID ? 2 : 1), 15, WEATHERED_PUPIL)
      grid.set(left < MID ? left - 1 : left + 4, 16, skin.dark)
    }
    for (const x of [11, 12, 19, 20]) {
      grid.recolor(x, 18, skin.base, [BLUSH])
    }
    grid.set(12, 18, skin.dark)
    grid.set(19, 18, skin.dark)
  }
  if (features.blindEye) {
    grid.rect(19, 14, 21, 15, MILKY_EYE)
    grid.line(20, 9, 21, 19, SCAR)
  }
  if (features.worn) {
    for (const left of [10, 18]) {
      grid.rect(left, 13, left + 3, 14, skin.dark)
      grid.rect(left, 14, left + 3, 14, LASH)
    }
    for (const x of [11, 12, 19, 20]) {
      grid.recolor(x, 18, skin.base, [BLUSH])
    }
    grid.set(11, 18, skin.dark)
    grid.set(20, 18, skin.dark)
  }
  if (features.eyeBags) {
    for (const left of [10, 18]) {
      grid.rect(left + 1, 17, left + 3, 17, shade(skin.dark, -0.25))
    }
  }
  if (features.stubble) {
    grid.ellipse(MID, 20, 5, 2, (x, y) => (y >= 20 && (x * 2 + y) % 3 === 0 && face.includes(grid.get(x, y) ?? '') ? shade(skin.dark, -0.15) : null))
  }
  if (features.moustache) {
    grid.rect(12, 18, 19, 18, hair.base)
    grid.rect(13, 19, 18, 19, hair.dark)
    grid.set(12, 19, hair.dark)
    grid.set(19, 20, hair.dark)
    grid.set(12, 20, hair.dark)
  }
  if (features.pipe) {
    grid.line(17, 20, 21, 22, CLAY.dark)
    grid.rect(21, 19, 23, 22, (x) => (x === 21 ? CLAY.light : CLAY.base))
    grid.rect(21, 19, 23, 19, '#3a2a1e')
    grid.set(22, 19, EMBER)
  }
  if (features.missingEar) {
    // Hair swept back on that side to show what's left
    grid.rect(7, 13, 9, 19, (x, y) => (x === 9 || y > 13 ? skin.base : null))
    for (const [x, y] of [[8, 14], [9, 15], [8, 16], [9, 17]] as const) {
      grid.set(x, y, SCAR)
    }
  }
  if (features.bandage) {
    const [handX, handY] = leftHand
    for (let y = handY - 4; y <= handY - 1; y++) {
      for (let x = handX - 1; x <= handX + 2; x++) {
        // Only the sleeve itself, so the wrapping never spills onto the chest
        grid.recolor(x, y, BANDAGE[y % 2], tones(sleeve))
      }
    }
  }
  if (features.warPaint) {
    for (const [x, y] of [[10, 17], [11, 17], [12, 17], [19, 17], [20, 17], [21, 17], [10, 18], [21, 18]] as const) {
      grid.set(x, y, '#a8281e')
    }
  }
  if (features.greatAxe) {
    grid.line(25, FEET, 27, 14, WOOD_DARK)
    grid.line(26, FEET, 28, 14, WOOD)
    grid.polygon([[27, 10], [31, 7], [31, 21], [27, 18]], (x, y) => (x > 29 ? STEEL.light : y < 14 ? STEEL.base : STEEL.dark))
    grid.set(28, 11, WHITE)
  }
  if (features.soot) {
    for (const [x, y] of [[11, 17], [12, 18], [20, 16], [13, 26], [18, 31], [10, 34], [21, 35]] as const) {
      grid.set(x, y, '#2a2226')
    }
  }
  if (features.beard) {
    paintBeard(grid, hair, 'front')
    grid.recolor(15, 19, LIPS, [hair.base, hair.light, hair.dark])
    grid.set(16, 19, LIPS)
  }
  if (features.carving) {
    grid.rect(20, 30, 20, 30, '#3a2a1e')
    grid.rect(19, 31, 21, 32, WOOD)
    grid.set(22, 31, WOOD)
    grid.set(18, 32, WOOD_DARK)
    grid.set(21, 31, '#1a120c')
  }
  if (features.patched) {
    for (const [x, y] of [[11, 25], [18, 29], [9, 33]] as const) {
      grid.rect(x, y, x + 1, y + 1, '#8a7a5a')
      grid.set(x + 1, y + 1, '#5a4a3a')
    }
  }
}

/** How a story character's face looks on a line. */
export type Expression =
  | 'neutral'
  | 'happy'
  | 'stern'
  | 'sad'
  | 'surprised'
  | 'angry'
  | 'crying'
  | 'laughing'
  | 'scared'
  | 'smirk'
  | 'blush'

export const EXPRESSIONS: readonly Expression[] = [
  'neutral',
  'happy',
  'stern',
  'sad',
  'surprised',
  'angry',
  'crying',
  'laughing',
  'scared',
  'smirk',
  'blush',
]

/** A face at one moment: its expression, and whether the eyes are mid-blink or the mouth mid-word. */
export interface Face {
  expression: Expression
  blinking?: boolean
  talking?: boolean
  /** Mid-breath: the shoulders, arms, and chest risen a pixel, as a character breathes in. */
  inhaling?: boolean
  /** Where the eyes are looking: straight ahead, back over the shoulder, or down. */
  gaze?: 'ahead' | 'back' | 'down'
}

const MOUTH = '#4a2028'

/** The brows' colour and the row they sit on, which is lower on an older, heavier-browed face. */
interface Brow {
  color: string
  row: number
}

/** The mouth for each expression, drawn over the plain lips; a neutral face keeps its lips. */
const MOUTHS: Record<Expression, readonly Point[]> = {
  neutral: [],
  happy: [[14, 18], [15, 19], [16, 19], [17, 18]],
  stern: [[14, 19], [15, 19], [16, 19], [17, 19]],
  sad: [[14, 20], [15, 19], [16, 19], [17, 20]],
  surprised: [[15, 19], [16, 19], [15, 20], [16, 20]],
  angry: [[14, 20], [15, 19], [16, 19], [17, 20], [15, 20], [16, 20]],
  crying: [[14, 20], [15, 19], [16, 19], [17, 20]],
  laughing: [[14, 18], [17, 18], [14, 19], [15, 19], [16, 19], [17, 19], [15, 20], [16, 20]],
  scared: [[14, 20], [15, 19], [16, 20], [17, 19]],
  smirk: [[14, 19], [15, 19], [16, 19], [17, 18]],
  blush: [[14, 19], [15, 20], [16, 19], [17, 20]],
}

const TEAR = '#9ad4f4'

/** Eyes squeezed into happy arcs. */
const SMILING_EYES: ReadonlySet<Expression> = new Set(['happy', 'laughing'])

/** Eyes with the lid dropped over the top of the iris. */
const NARROWED_EYES: ReadonlySet<Expression> = new Set(['stern', 'angry', 'smirk'])

/**
 * Changes the eyes, brows, and mouth to show a feeling. It only paints over bare skin and the eyes and lips themselves,
 * so hair, beards, moustaches, and hats drawn on top stay as they are; a moustached face shows its mood in its eyes.
 */
function paintExpression(grid: PixelGrid, { expression, blinking, talking }: Face, skin: Ramp, iris: Ramp, brow: Brow): void {
  const bareSkin = tones(skin)
  const eyeColors = [LASH, WHITE, MILKY_EYE, WEATHERED_PUPIL, ...tones(iris)]
  const closed = blinking ? 'shut' : SMILING_EYES.has(expression) ? 'smiling' : null
  for (const left of [10, 18]) {
    // `inward` points toward the nose, so one set of offsets draws both eyes as mirror images.
    const inward = left < MID ? 1 : -1
    const inner = left < MID ? left + 3 : left
    const outer = left < MID ? left : left + 3
    const browOuter = inner - 2 * inward
    if (closed) {
      grid.rect(left - 1, 12, left + 4, 16, (x, y) => (eyeColors.includes(grid.get(x, y) ?? '') ? skin.base : null))
      const lid: Point[] = closed === 'shut' ? [[left, 15], [left + 1, 15], [left + 2, 15], [left + 3, 15]] : [[outer, 15], [left + 1, 14], [left + 2, 14], [inner, 15]]
      for (const [x, y] of lid) {
        grid.recolor(x, y, LASH, bareSkin)
      }
    }
    const { row } = brow
    const sadBrows: Point[] = [[inner, row - 1], [browOuter, row + 1], [browOuter - inward, row + 1]]
    const raisedBrows: Point[] = [[inner, row - 1], [inner - inward, row - 1], [browOuter, row - 1]]
    const brows: Partial<Record<Expression, Point[]>> = {
      stern: [[inner, row + 1], [inner - inward, row + 1], [inner, row + 2]],
      sad: sadBrows,
      surprised: raisedBrows,
      // A hard slant down toward the nose.
      angry: [[inner, row + 2], [inner - inward, row + 1], [browOuter, row], [inner, row + 1]],
      crying: sadBrows,
      scared: [...raisedBrows, [browOuter - inward, row]],
      // Only the brow on the viewer's right goes up.
      smirk: left > MID ? raisedBrows : [],
    }
    for (const [x, y] of brows[expression] ?? []) {
      grid.recolor(x, y, brow.color, bareSkin)
    }
    if (NARROWED_EYES.has(expression) && !closed && (expression !== 'smirk' || left < MID)) {
      grid.rect(left, 14, left + 3, 14, (x, y) => (eyeColors.includes(grid.get(x, y) ?? '') ? LASH : null))
    }
    if (expression === 'scared' && !closed) {
      // Wide, staring eyes: the iris shrinks to a pinprick in the white.
      grid.rect(left, 13, left + 3, 16, (x, y) => (tones(iris).includes(grid.get(x, y) ?? '') ? WHITE : null))
      grid.set(left + (left < MID ? 2 : 1), 14, LASH)
    }
    if (expression === 'crying') {
      // Tears run from the inner corner of each eye down the cheek.
      for (const [x, y] of [[inner, 16], [inner, 17], [inner - inward, 18]] as const) {
        grid.recolor(x, y, TEAR, bareSkin)
      }
    }
    if (expression === 'blush') {
      // A deep flush right across both cheeks.
      grid.rect(left, 16, left + 3, 17, (x, y) => (bareSkin.includes(grid.get(x, y) ?? '') ? BLUSH : null))
    }
  }
  const mouth = talking ? [...MOUTHS[expression], [15, 20], [16, 20]] : MOUTHS[expression]
  if (MOUTHS[expression].length > 0) {
    grid.rect(15, 19, 16, 19, (x, y) => (grid.get(x, y) === LIPS ? skin.base : null))
  }
  for (const [x, y] of mouth) {
    grid.recolor(x, y, MOUTH, [...bareSkin, LIPS, BLUSH])
  }
}

const RESTING_FACE: Face = { expression: 'neutral' }

/** Which way a story figure looks: at the viewer, or turned three-quarters toward the viewer's left or right. */
export type StageFacing = 'front' | 'left' | 'right'

/**
 * How far the middle of the figure moves toward the side it faces. The head, down to `neck`, turns further than the
 * body, as when someone looks round at a person beside them, but each part moves as a whole so the body stays upright.
 */
function turnShift(y: number, neck: number): number {
  return y <= neck ? 5 : 2
}

/** The figure flipped left to right. */
function mirrored(grid: PixelGrid): PixelGrid {
  const flipped = grid.blank()
  for (let y = 0; y < grid.pixelHeight; y++) {
    for (let x = 0; x < grid.pixelWidth; x++) {
      const cell = grid.pixel(x, y)
      if (cell) {
        flipped.setPixel(grid.pixelWidth - 1 - x, y, cell)
      }
    }
  }
  return flipped
}

/**
 * Turns a front-facing figure three-quarters to the viewer's right. Each row is stretched on the near side and
 * squeezed on the far side, so the face, eyes, and chest slide toward where the figure is looking while its outline
 * stays the same. Poses gesture with the hand on the viewer's right, so the gesture reaches toward whoever it faces.
 */
function turnRight(front: PixelGrid, neck: number): PixelGrid {
  const turned = front.blank()
  const detail = front.detail
  const last = front.pixelWidth - 1
  const center = last / 2
  for (let y = 0; y < front.pixelHeight; y++) {
    const middle = center + turnShift(Math.floor(y / detail), neck) * detail
    for (let x = 0; x <= last; x++) {
      const source = x <= middle ? (x * center) / middle : center + ((x - middle) * (last - center)) / (last - middle)
      const cell = front.pixel(Math.round(source), y)
      if (cell) {
        turned.setPixel(x, y, cell)
      }
    }
  }
  return turned
}

/** A full-body figure for story scenes, turned to face where it's looking. */
export function paintFigure(
  appearance: Appearance,
  pose: Pose,
  features: CharacterFeatures = {},
  face: Face = RESTING_FACE,
  facing: StageFacing = 'front',
  detail = 1,
): PixelGrid {
  const front = paintFrontFigure(appearance, pose, features, face, detail)
  if (facing === 'front') {
    return front
  }
  const neck = FIGURE_HEADROOM + BODY_TOP - 1 + (pose === 'kneel' ? KNEEL_DROP : 0)
  // Facing left is the exact mirror image of facing right.
  return facing === 'right' ? turnRight(front, neck) : mirrored(turnRight(front, neck))
}

/** The soft plum outline round every story figure. */
const FIGURE_OUTLINE = '#4a3656'

/** Lifts a colour toward a soft pastel: a little less saturated and a little lighter. */
function soften(color: string): string {
  const channels = [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16))
  const average = (channels[0] + channels[1] + channels[2]) / 3
  return `#${channels
    .map((channel) => average + (channel - average) * 0.85)
    .map((channel) => Math.round(channel + (255 - channel) * 0.14))
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`
}

/** A white glint on the darkest part of each open eye. The blind eye gets none. */
function paintSparkles(grid: PixelGrid, face: Face, iris: Ramp, features: CharacterFeatures): void {
  if (face.blinking || SMILING_EYES.has(face.expression)) {
    return
  }
  for (const left of [10, 18]) {
    if (left === 18 && features.blindEye) {
      continue
    }
    const pupils = [iris.dark, WEATHERED_PUPIL]
    let glint: Point | null = null
    for (let y = 12; y <= 16 && !glint; y++) {
      for (let x = left; x <= left + 3 && !glint; x++) {
        if (pupils.includes(grid.get(x, y) ?? '')) {
          glint = [x, y]
        }
      }
    }
    if (glint) {
      grid.set(glint[0], glint[1], WHITE)
    }
  }
}

/** The figure facing the viewer: the same head as the portrait, on a short chibi body in its own costume, posed. */
function paintFrontFigure(appearance: Appearance, pose: Pose, features: CharacterFeatures, face: Face, detail: number): PixelGrid {
  const grid = new PixelGrid(FIGURE_WIDTH, WORK_HEIGHT, detail)
  const { skin, hair, cloth, iris } = heroPalette(appearance)
  const costume = features.costume ?? OUTFIT_COSTUMES[appearance.outfit]
  const dress = costumeArms(costume, cloth, skin)
  const [leftArm, rightArm] = armsFor(pose, Boolean(features.broad))
  const thickness = features.broad ? 3 : 2

  paintBehind(grid, appearance, hair, cloth)
  paintCostumeBehind(grid, costume, cloth)
  grid.rect(14, 19, 17, BODY_TOP + 1, skin.dark)
  paintCostume(grid, costume, cloth, skin, STANCES[pose] ?? 'together')

  const paintArms = (onlyRaised: boolean) => {
    for (const arm of [leftArm, rightArm]) {
      const [handX, handY] = arm[2]
      if (onlyRaised && handY > BODY_TOP) {
        continue
      }
      limb(grid, arm, dress.sleeve, thickness)
      if (dress.cuff) {
        const [elbowX, elbowY] = arm[1]
        const cuffX = Math.round(elbowX + (handX - elbowX) * 0.6)
        const cuffY = Math.round(elbowY + (handY - elbowY) * 0.6)
        grid.rect(cuffX - 1, cuffY - 1, cuffX + thickness, cuffY, (x, y) => (tones(dress.sleeve).includes(grid.get(x, y) ?? '') ? (dress.cuff ?? null) : null))
      }
      const hand = dress.glove ?? skin.base
      grid.rect(handX, handY, handX + thickness - 1, handY + 1, (x) => (x === handX ? shade(hand, 0.15) : hand))
    }
  }
  paintArms(false)
  paintCostumeOverArms(grid, costume, {
    left: leftArm[2][0] === LEFT_DOWN[2][0] && leftArm[2][1] === LEFT_DOWN[2][1],
    right: rightArm[2][1] === RIGHT_DOWN[2][1] && Math.abs(rightArm[2][0] - RIGHT_DOWN[2][0]) <= 1,
  })
  if (pose === 'bound') {
    grid.rect(12, 28, 19, 29, (x) => (x % 2 ? '#a08a5a' : '#7a6a42'))
  }
  figureItem(grid, appearance, pose, leftArm[2])

  paintFace(grid, appearance, skin, hair, iris)
  paintHair(grid, appearance, hair, skin, cloth)
  paintRaceFeatures(grid, appearance, skin, hair, iris, 'front')
  paintHat(grid, appearance, iris, 'front')
  beardOverHelm(grid, appearance, hair, 'front')
  paintCostumeHead(grid, costume, tones(hair))
  paintFeatures(grid, features, skin, hair, dress.sleeve, leftArm[2])
  const brow = features.weathered ? { color: hair.base, row: 12 } : { color: browColor(appearance, skin, hair), row: 11 }
  paintExpression(grid, face, skin, iris, brow)
  paintSparkles(grid, face, iris, features)
  paintCostumeFace(grid, costume)
  // Hands raised past the chin are painted again, so the hair and face don't hide them.
  paintArms(true)
  const handColor = dress.glove ?? skin.base
  refineFigure(
    grid,
    { skin, hair, iris, lash: LASH, white: WHITE, lips: LIPS, blush: BLUSH },
    [leftArm, rightArm].map((arm) => ({ at: arm[2], width: thickness, color: handColor })),
    FEET,
  )

  const posed = pose === 'kneel' ? kneelDown(grid, hasLongSkirt(costume)) : grid
  const figure = new PixelGrid(FIGURE_WIDTH, FIGURE_HEIGHT, detail)
  for (let y = 0; y < posed.pixelHeight; y++) {
    for (let x = 0; x < posed.pixelWidth; x++) {
      const cell = posed.pixel(x, y)
      if (cell) {
        figure.setPixel(x, y + FIGURE_HEADROOM * detail, cell)
      }
    }
  }
  paintTallHat(figure, costume, topRow(grid) + FIGURE_HEADROOM + (pose === 'kneel' ? KNEEL_DROP : 0))
  figure.cells.forEach((cell, index) => {
    if (cell) {
      figure.cells[index] = soften(cell)
    }
  })
  figure.outline(FIGURE_OUTLINE)
  return figure
}

/**
 * Lowers a standing figure onto one knee: everything above the hips sinks by KNEEL_DROP, the left leg folds under with
 * its knee on the ground, and the right leg bends with its knee raised. A long skirt simply pools on the ground.
 */
function kneelDown(standing: PixelGrid, longSkirt: boolean): PixelGrid {
  const kneeling = standing.blank()
  const detail = standing.detail
  const legs = (x: number) => standing.get(x, HIPS + 1) ?? LEATHER.base
  if (!longSkirt) {
    const trousers = legs(13)
    const boot = standing.get(12, FEET) ?? '#2a2018'
    const top = HIPS + KNEEL_DROP
    // The left knee rests on the ground, and its shin lies flat behind, ending in a boot heel.
    kneeling.rect(12, top, 14, top, trousers)
    kneeling.rect(8, top + 1, 14, FEET, (_x, y) => (y === FEET ? shade(trousers, -0.25) : trousers))
    kneeling.rect(6, top + 1, 7, FEET, boot)
    // The right thigh juts out to a raised knee, and the shin drops to a planted boot.
    kneeling.rect(17, top, 22, top, shade(trousers, 0.15))
    kneeling.rect(20, top + 1, 22, FEET - 1, trousers)
    kneeling.rect(20, FEET, 23, FEET, boot)
  }
  for (let y = 0; y + KNEEL_DROP * detail < standing.pixelHeight; y++) {
    for (let x = 0; x < standing.pixelWidth; x++) {
      // Below the hips only the hands and what they hold come along, not the standing legs.
      const [unitX, unitY] = [Math.floor(x / detail), Math.floor(y / detail)]
      const standingLeg = !longSkirt && unitY >= HIPS && unitX >= 11 && unitX <= 20
      const cell = standing.pixel(x, y)
      if (cell && !standingLeg) {
        kneeling.setPixel(x, y + KNEEL_DROP * detail, cell)
      }
    }
  }
  return kneeling
}
