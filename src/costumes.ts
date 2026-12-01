import { PixelGrid, ramp, shade, type Ramp } from './pixel'

/**
 * Everything a story figure wears below the chin. The hero's four outfits each have one, and every recurring character
 * has their own, so the cast can be told apart at a glance.
 */
export type Costume =
  | 'knight'
  | 'mage'
  | 'ranger'
  | 'dark-knight'
  | 'sergeant'
  | 'bandit'
  | 'witch'
  | 'warlord'
  | 'baron'
  | 'fallen-noble'
  | 'matron'
  | 'grandmother'
  | 'priestess'
  | 'healer'
  | 'ward'

/** The row where the chibi body starts, just under the chin. Rows above belong to the head. */
export const BODY_TOP = 22
/** The row where the legs start. */
export const HIPS = 32
/** The bottom row of the boots. */
export const FEET = 38

type Point = readonly [number, number]

const GOLD = '#f0d070'
const BELT = '#4a3a30'
const EMBER = '#ff8a3a'
const BONE = '#f4ecd0'

/** Draws in body coordinates, where row 0 is the top of the shoulders. */
/** How much narrower than the head the costumes are drawn: every column is pulled this far toward the middle. */
const SLIM = 0.75

/** A column pulled in toward the middle of the figure, so bodies sit slim under the big chibi head. */
function slim(x: number): number {
  return Math.round(15.5 + (x - 15.5) * SLIM)
}

/** Draws in body coordinates, where row 0 is the top of the shoulders and columns are slimmed toward the middle. */
/**
 * How a figure stands on its feet: together, planted wide apart, a little apart, or with its weight on one leg and the
 * other foot turned out.
 */
export type Stance = 'together' | 'wide' | 'apart' | 'weight-shift'

/** How far each leg sits from where it stands with the feet together, row by row from the hip (row 10) down. */
function legShift(stance: Stance, side: 'left' | 'right', row: number): number {
  const outward = side === 'left' ? -1 : 1
  switch (stance) {
    case 'wide':
      return outward * (row >= 12 ? 2 : 1)
    case 'apart':
      return outward * (row >= 13 ? 1 : 0)
    case 'weight-shift':
      return side === 'right' ? (row >= 14 ? 2 : row >= 12 ? 1 : 0) : 0
    default:
      return 0
  }
}

class Body {
  readonly grid: PixelGrid
  readonly stance: Stance

  constructor(grid: PixelGrid, stance: Stance = 'together') {
    this.grid = grid
    this.stance = stance
  }

  rect(x0: number, y0: number, x1: number, y1: number, color: string | ((x: number, y: number) => string | null)): void {
    this.exactRect(slim(x0), y0, slim(x1), y1, color)
  }

  set(x: number, y: number, color: string): void {
    this.grid.set(slim(x), BODY_TOP + y, color)
  }

  clear(x: number, y: number): void {
    this.grid.clear(slim(x), BODY_TOP + y)
  }

  /** A block of cloth lit from the left: a highlight down its left edge and a shadow down its right. */
  panel(x0: number, y0: number, x1: number, y1: number, color: string): void {
    const { light, base, dark } = cloth(color)
    const [left, right] = [slim(x0), slim(x1)]
    this.exactRect(left, y0, right, y1, (x) => (x === left ? light : x >= right - 1 ? dark : base))
  }

  /** A garment that flares out toward the hem, one pixel wider on each side every `flare` rows. */
  skirt(left: number, right: number, bottom: number, flare: number, color: string): void {
    for (let y = 0; y <= bottom; y++) {
      const spread = Math.floor(y / flare)
      const { light, base, dark } = cloth(color)
      const [x0, x1] = [slim(left) - spread, slim(right) + spread]
      this.exactRect(x0, y, x1, y, (x) => (x === x0 ? light : x >= x1 - 1 ? dark : base))
    }
  }

  /** Legs and boots keep their width: only the body above them is slimmed. */
  legs(color: string): void {
    const { light, base, dark } = cloth(color)
    for (const [side, left, right] of [['left', 12, 14], ['right', 17, 19]] as const) {
      for (let row = 10; row <= 13; row++) {
        const shift = legShift(this.stance, side, row)
        this.exactRect(left + shift, row, right + shift, row, (x) => (x === left + shift ? light : x === right + shift ? dark : base))
      }
    }
  }

  boots(color: string): void {
    for (const [side, left, right] of [['left', 11, 14], ['right', 17, 20]] as const) {
      const shift = legShift(this.stance, side, 14)
      this.exactRect(left + shift, 14, right + shift, 16, color)
      this.exactRect(left + shift, 14, right + shift, 14, shade(color, 0.2))
    }
  }

  private exactRect(x0: number, y0: number, x1: number, y1: number, color: string | ((x: number, y: number) => string | null)): void {
    this.grid.rect(x0, BODY_TOP + y0, x1, BODY_TOP + y1, typeof color === 'string' ? color : (x, y) => color(x, y - BODY_TOP))
  }
}

function cloth(color: string): Ramp {
  return ramp(color, 0.22, 0.3)
}

/** The outfit colours are deep, for portraits; on the small story figures cloth dyed with them reads a shade brighter. */
function dye(outfit: Ramp): string {
  return shade(outfit.base, 0.25)
}

/** What a costume puts on the arms: the sleeves, and gloves or gauntlets if the hands aren't bare. */
export interface CostumeArms {
  sleeve: Ramp
  glove?: string
  /** A band round each forearm, such as a warlord's bracers. */
  cuff?: string
}

export function costumeArms(costume: Costume, outfit: Ramp, skin: Ramp): CostumeArms {
  switch (costume) {
    case 'knight':
      return { sleeve: cloth('#a8b0b8') }
    case 'mage':
    case 'ranger':
      return { sleeve: cloth(dye(outfit)) }
    case 'dark-knight':
      return { sleeve: cloth('#4a4a56'), glove: '#4a4a56' }
    case 'sergeant':
      return { sleeve: cloth('#5a7a52') }
    case 'bandit':
      return { sleeve: cloth('#5a4a3e') }
    case 'witch':
      return { sleeve: cloth('#5a5466') }
    case 'warlord':
      return { sleeve: skin, cuff: '#7a4a2c' }
    case 'baron':
      return { sleeve: cloth('#6a4a8a'), glove: '#f4f0f0' }
    case 'fallen-noble':
      return { sleeve: cloth('#7a5a7a') }
    case 'matron':
      return { sleeve: cloth('#7a6a5a') }
    case 'grandmother':
      return { sleeve: cloth('#c07a5a') }
    case 'priestess':
      return { sleeve: cloth('#e8e0cc') }
    case 'healer':
      return { sleeve: cloth('#6a8a5a') }
    case 'ward':
      return { sleeve: cloth('#8a8680') }
  }
}

/** Whether a long robe or dress hides the legs, so a kneeling figure's hem simply pools on the ground. */
export function hasLongSkirt(costume: Costume): boolean {
  return costume === 'mage' || costume === 'witch' || costume === 'grandmother' || costume === 'priestess' || costume === 'healer'
}

/** What hangs behind the body: a cloak's back, or a quiver poking up over the shoulder. */
export function paintCostumeBehind(grid: PixelGrid, costume: Costume, outfit: Ramp): void {
  const body = new Body(grid)
  if (costume === 'ranger') {
    body.rect(22, -4, 24, 3, '#7a5030')
    body.set(22, -5, '#e8e0d0')
    body.set(24, -5, '#e8e0d0')
    body.set(23, -6, '#c04848')
  }
  if (costume === 'bandit' || costume === 'priestess') {
    // A hood, its back framing the head.
    grid.ellipse(15.5, 12, 10.5, 11, costume === 'bandit' ? '#4a3c32' : '#cfc6ae')
  }
  if (costume === 'ranger' || costume === 'dark-knight' || costume === 'fallen-noble') {
    const cape = costume === 'fallen-noble' ? '#5a3e5a' : shade(dye(outfit), -0.15)
    const bottom = costume === 'fallen-noble' ? 9 : 12
    body.rect(8, 0, 23, bottom, cape)
    for (let x = 8; x <= 23; x += costume === 'fallen-noble' ? 2 : 3) {
      body.clear(x, bottom)
    }
  }
}

/** The torso and legs, drawn before the arms. */
export function paintCostume(grid: PixelGrid, costume: Costume, outfit: Ramp, skin: Ramp, stance: Stance = 'together'): void {
  const body = new Body(grid, stance)
  switch (costume) {
    case 'knight':
      body.legs('#7a8088')
      body.boots('#4a3a30')
      body.panel(10, 0, 21, 10, '#a8b0b8')
      for (let y = 0; y <= 10; y += 2) {
        for (let x = 10; x <= 21; x += 2) {
          body.set(x + (y % 4 ? 1 : 0), y, '#8a9098')
        }
      }
      body.panel(12, 1, 19, 11, dye(outfit))
      body.rect(14, 4, 17, 6, GOLD)
      body.rect(10, 8, 21, 8, BELT)
      break
    case 'mage':
      body.skirt(11, 20, 15, 3, dye(outfit))
      for (const [x, y] of [[12, 4], [18, 7], [14, 11], [20, 12], [10, 13]] as const) {
        body.set(x, y, '#fff4c0')
      }
      body.rect(11, 6, 20, 6, '#d8c090')
      body.boots('#4a3a30')
      break
    case 'ranger':
      body.legs('#6a5a48')
      body.boots('#5a3a26')
      body.panel(11, 0, 20, 9, '#8a6040')
      body.rect(11, 7, 20, 7, '#4a3020')
      for (let i = 0; i < 8; i++) {
        body.set(12 + i, i, '#4a3020')
      }
      break
    case 'dark-knight':
      body.legs('#3a3a44')
      body.boots('#22222a')
      body.panel(10, 0, 21, 10, '#4a4a56')
      body.rect(15, 1, 16, 9, EMBER)
      body.rect(11, 5, 20, 5, EMBER)
      body.rect(10, 9, 21, 9, '#2a2a30')
      break
    case 'sergeant': {
      const coat = '#5a7a52'
      body.legs('#6a6470')
      body.boots('#3a2a26')
      body.panel(9, 0, 22, 11, coat)
      body.rect(15, 8, 16, 11, shade(coat, -0.35))
      for (let i = 0; i < 7; i++) {
        body.set(11 + i, 1 + i, '#c04848')
        body.set(12 + i, 1 + i, '#c04848')
      }
      for (const y of [2, 4, 6]) {
        body.set(13, y, GOLD)
        body.set(18, y, GOLD)
      }
      body.rect(9, 7, 22, 7, '#5a3a26')
      body.rect(15, 7, 16, 7, GOLD)
      break
    }
    case 'bandit': {
      const cloak = '#5a4a3e'
      body.legs('#4a4450')
      body.boots('#3a2a26')
      // The old king's tabard, faded, under a ragged cloak. It takes his colours, so it turns crimson if he joins the hero.
      body.panel(13, 0, 18, 9, dye(outfit))
      for (const [x, y] of [[15, 2], [15, 3], [16, 3], [16, 4]] as const) {
        body.set(x, y, GOLD)
      }
      body.panel(8, 0, 12, 12, cloak)
      body.panel(19, 0, 23, 12, cloak)
      for (let x = 9; x <= 23; x += 3) {
        body.clear(x, 12)
        if (x < 13 || x > 18) {
          body.clear(x, 11)
        }
      }
      body.rect(13, 8, 18, 8, '#3a2a26')
      break
    }
    case 'witch': {
      // A long, narrow dress that falls nearly straight, its ragged hem smouldering with embers.
      const flare = 6
      body.skirt(12, 19, 14, flare, '#5a5466')
      const spread = Math.floor(14 / flare)
      for (let x = slim(12) - spread; x <= slim(19) + spread; x++) {
        body.set(x, 14 + (x % 2), x % 3 ? EMBER : '#ffc060')
      }
      body.rect(10, 6, 21, 6, '#2a2430')
      body.boots('#2a2430')
      break
    }
    case 'warlord':
      body.panel(10, 2, 21, 8, skin.base)
      body.rect(15, 4, 16, 7, skin.dark)
      body.rect(12, 5, 13, 5, skin.dark)
      body.rect(18, 5, 19, 5, skin.dark)
      body.rect(10, 9, 21, 9, '#5a3a26')
      body.rect(14, 9, 17, 10, '#e8e0c8')
      body.set(15, 10, '#3a2a26')
      body.set(16, 10, '#3a2a26')
      body.legs(skin.base)
      body.rect(11, 10, 20, 12, (x) => (x % 3 ? '#a83838' : '#8a2a2e'))
      body.boots('#8a6a4a')
      break
    case 'baron': {
      const coat = '#6a4a8a'
      body.legs('#3a3448')
      body.boots('#22202a')
      body.panel(10, 0, 21, 13, coat)
      body.rect(15, 3, 16, 13, shade(coat, -0.35))
      body.rect(10, 10, 21, 10, '#2a2430')
      body.set(15, 10, GOLD)
      break
    }
    case 'fallen-noble': {
      const doublet = '#7a5a7a'
      body.legs('#5a5060')
      body.boots('#4a3a30')
      body.panel(10, 0, 21, 9, doublet)
      body.rect(10, 0, 21, 0, '#f0e8e0')
      // The Varn tower, in tarnished gold.
      body.rect(14, 3, 17, 6, '#c8a050')
      body.rect(15, 2, 16, 2, '#c8a050')
      body.set(15, 4, doublet)
      body.set(16, 4, doublet)
      body.rect(10, 8, 21, 8, BELT)
      body.set(15, 8, '#c8a050')
      break
    }
    case 'matron':
      body.skirt(10, 21, 13, 5, '#7a6a5a')
      for (const [x, y, color] of [[11, 3, '#8a5a6a'], [18, 6, '#5a7a8a'], [12, 9, '#6a8a5a'], [19, 10, '#a07a4a']] as const) {
        body.rect(x, y, x + 2, y + 2, color)
      }
      body.rect(10, 7, 21, 7, BELT)
      // A ring of keys at the belt.
      body.rect(13, 8, 15, 10, GOLD)
      body.set(14, 9, BELT)
      body.boots('#3a2a26')
      break
    case 'grandmother':
      body.skirt(10, 21, 14, 4, '#7a8ab0')
      body.rect(12, 5, 19, 13, '#f4f0e8')
      body.rect(12, 5, 19, 5, '#e0d8c8')
      for (let y = 0; y <= 4; y++) {
        for (let x = 9 + y; x <= 22 - y; x++) {
          body.set(x, y, (x + y) % 2 ? '#c07a5a' : '#d8a080')
        }
      }
      body.boots('#4a3a40')
      break
    case 'priestess':
      body.skirt(10, 21, 15, 4, '#e8e0cc')
      body.rect(10, 7, 21, 8, '#c8a070')
      for (let i = 0; i < 6; i++) {
        body.set(11 + i, 1 + i, '#f8f4e8')
        body.set(20 - i, 1 + i, '#f8f4e8')
      }
      body.rect(15, 6, 16, 7, EMBER)
      body.set(15, 6, '#ffd070')
      body.boots('#8a7a60')
      break
    case 'healer':
      // A sage-green dress under a white apron sewn with a green leaf, rolled bandages and herb pouches at the belt
      body.skirt(11, 20, 15, 4, '#6a8a5a')
      body.rect(12, 3, 19, 13, '#f4f0e8')
      body.rect(12, 3, 19, 3, '#e0dccf')
      body.rect(15, 6, 16, 8, '#4a8a4a')
      body.set(14, 7, '#4a8a4a')
      body.set(17, 6, '#4a8a4a')
      body.rect(11, 9, 20, 9, '#7a5a3a')
      body.rect(12, 10, 13, 11, '#e8e0d0')
      body.rect(18, 10, 19, 12, '#8a6a4a')
      body.boots('#5a4030')
      break
    case 'ward':
      // A plain grey smock, too big for him, a rope belt, and boots that were someone else's first
      body.legs('#6a6058')
      body.panel(10, 0, 21, 11, '#8a8680')
      body.rect(10, 0, 21, 0, '#a8a49c')
      body.rect(11, 7, 20, 7, '#a08a5a')
      body.set(13, 4, '#6a665e')
      body.set(18, 9, '#6a665e')
      body.boots('#4a3a30')
      break
  }
}

/**
 * What sits over the arms: shoulder pieces, collars, and things carried. `armsDown` says which hands hang at the sides,
 * so something held in a hand only appears while that hand is down.
 */
export function paintCostumeOverArms(grid: PixelGrid, costume: Costume, armsDown: { left: boolean; right: boolean }): void {
  const body = new Body(grid)
  switch (costume) {
    case 'knight':
      body.rect(6, 0, 9, 3, '#c8d0d8')
      body.rect(22, 0, 25, 3, '#a8b0b8')
      body.rect(6, 0, 9, 0, '#e8eef4')
      break
    case 'dark-knight':
      body.rect(5, 0, 9, 3, '#5a5a66')
      body.rect(22, 0, 26, 3, '#3a3a44')
      for (const [x, y] of [[5, -1], [4, -2], [26, -1], [27, -2]] as const) {
        body.set(x, y, '#e8e0d0')
      }
      break
    case 'mage':
      if (armsDown.right) {
        body.rect(19, 7, 21, 9, '#7a4a2c')
        body.set(20, 8, GOLD)
      }
      break
    case 'sergeant':
      if (armsDown.left) {
        // A sergeant's chevron on the sleeve.
        body.set(7, 3, GOLD)
        body.set(8, 4, GOLD)
        body.set(7, 4, GOLD)
      }
      break
    case 'witch':
      // The jar of moths at her hip.
      body.rect(19, 8, 21, 11, '#bfe0f0')
      body.rect(19, 8, 21, 8, '#7a5a3a')
      body.set(20, 10, '#f4ead0')
      break
    case 'warlord':
      for (let x = 5; x <= 26; x++) {
        body.set(x, 0, x % 2 ? '#8a6a4a' : '#a88a6a')
        body.set(x, 1, '#8a6a4a')
        if (x % 3) {
          body.set(x, 2, '#6a4e36')
        }
      }
      for (const x of [11, 13, 15, 17, 19]) {
        body.set(x, 4, BONE)
      }
      break
    case 'baron':
      for (let x = 8; x <= 23; x++) {
        body.set(x, 0, '#f8f4f0')
        body.set(x, 1, x % 3 ? '#f8f4f0' : '#2a2430')
        if (x > 9 && x < 22) {
          body.set(x, 2, '#f0ece8')
        }
      }
      for (let i = 0; i < 5; i++) {
        body.set(11 + i, 2 + i, GOLD)
        body.set(20 - i, 2 + i, GOLD)
      }
      body.rect(15, 7, 16, 8, GOLD)
      body.set(15, 7, '#c04848')
      break
    case 'fallen-noble':
      // The old family sword at his hip.
      body.rect(4, 7, 4, 15, '#c0c4c8')
      body.rect(3, 7, 5, 7, '#c8a050')
      body.set(4, 6, '#7a5030')
      break
    case 'matron':
      if (armsDown.right) {
        // A crooked cane in the right hand.
        body.rect(25, 8, 25, 16, '#7a5030')
        body.rect(23, 8, 25, 8, '#7a5030')
      }
      break
    case 'priestess':
      if (armsDown.right) {
        for (let y = 10; y <= 14; y++) {
          body.set(24, y, y % 2 ? '#f8f4e8' : '#a89878')
        }
      }
      break
    case 'healer':
      // A satchel over the shoulder, its strap across the apron
      for (let i = 0; i < 9; i++) {
        body.set(11 + i, i, '#7a5a3a')
      }
      body.rect(20, 8, 23, 12, '#8a6a42')
      body.rect(20, 8, 23, 8, '#6a4a2a')
      break
    default:
      break
  }
}

/** What a costume changes about the head: scarves, hoods, a diadem. `hairTones` are the colours to cover. */
export function paintCostumeHead(grid: PixelGrid, costume: Costume, hairTones: readonly string[]): void {
  const top = topRow(grid)
  const cover = (color: (x: number, y: number) => string, rows: number, within: readonly string[] = hairTones) => {
    for (let y = top; y <= top + rows; y++) {
      for (let x = 0; x < grid.width; x++) {
        if (within.includes(grid.get(x, y) ?? '')) {
          grid.set(x, y, color(x, y))
        }
      }
    }
  }
  switch (costume) {
    case 'matron':
      cover((x, y) => ((x + y) % 4 ? '#c04848' : '#f0e0d0'), 4)
      knot(grid, top + 4, '#c04848')
      // A gold hoop in the ear.
      grid.rect(7, 17, 7, 18, GOLD)
      break
    case 'grandmother':
      cover((x, y) => ((x + y) % 4 ? '#5a8ab0' : '#8ab0d0'), 5)
      knot(grid, top + 5, '#5a8ab0')
      break
    case 'bandit':
      cover((x, y) => ((x + y) % 5 ? '#5a4a3e' : '#6e5e50'), 7)
      grid.rect(14, top - 1, 17, top - 1, '#5a4a3e')
      break
    case 'priestess':
      cover((x, y) => ((x + y) % 5 ? '#ddd4bc' : '#eae2cc'), 6)
      // A diadem of small bones, the god's ember at its centre.
      for (const x of [11, 13, 18, 20]) {
        grid.set(x, top + 4, BONE)
      }
      grid.rect(15, top + 3, 16, top + 4, EMBER)
      break
    default:
      break
  }
}

/** Things worn over the face, painted after the expression: a grandmother's spectacles. */
export function paintCostumeFace(grid: PixelGrid, costume: Costume): void {
  if (costume === 'grandmother') {
    for (const left of [9, 17]) {
      for (let x = left; x <= left + 5; x++) {
        grid.set(x, 12, '#c8a040')
        grid.set(x, 17, '#c8a040')
      }
      grid.rect(left, 12, left, 17, '#c8a040')
      grid.rect(left + 5, 12, left + 5, 17, '#c8a040')
    }
  }
}

/**
 * A hat too tall for the head's own rows, drawn into the finished figure with `top` as the head's top row there: the
 * Ash Witch's wide, burnt-brimmed hat.
 */
export function paintTallHat(grid: PixelGrid, costume: Costume, top: number): void {
  if (costume !== 'witch') {
    return
  }
  const felt = '#3a3446'
  for (let x = 3; x <= 28; x++) {
    grid.set(x, top + 4, felt)
    if (x > 5 && x < 26) {
      grid.set(x, top + 3, felt)
    }
  }
  for (let i = 0; i < 8; i++) {
    const half = 6 - Math.floor(i * 0.7)
    grid.rect(16 - half + i, top + 2 - i, 16 + half + i, top + 2 - i, i === 1 ? EMBER : felt)
  }
  grid.rect(25, top - 6, 26, top - 6, felt)
  grid.set(4, top + 4, '#ffb060')
  grid.set(27, top + 4, '#ffb060')
}

/** A scarf's knot, tied on the viewer's right side of the head. */
function knot(grid: PixelGrid, row: number, color: string): void {
  const points: Point[] = [[25, row], [26, row + 1], [25, row + 1]]
  for (const [x, y] of points) {
    grid.set(x, y, color)
  }
}

/** The first row with anything painted on it. */
export function topRow(grid: PixelGrid): number {
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      if (grid.get(x, y) !== null) {
        return y
      }
    }
  }
  return 0
}
