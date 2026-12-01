import { mix } from './figureDetail'
import { PixelGrid } from './pixel'

// ── Background people at double detail ──
// Fair-goers and sentries for the scenes painted at double resolution, so their pixels match the scene behind them.
// Each is painted side-on, facing right, on a small grid of half-size pixels, with its feet at the bottom middle,
// then shaded (lit along one edge, shadowed along the other) and outlined like the story figures.

/** A pixel rectangle in stage units, relative to the figure's feet: x, y, width, height, colour. */
export type FinePixel = readonly [number, number, number, number, string]

/** What a background person is doing this moment; the same poses the coarser figures use. */
export type FinePose = 'stand' | 'walk' | 'dance' | 'wave' | 'clap' | 'stretch' | 'sit' | 'lantern' | 'lean' | 'stir'

/** What a background person wears. */
export interface FineOutfit {
  style: 'dress' | 'tunic' | 'sentry'
  skin: string
  hair: string
  top: string
  bottom: string
  headwear: 'kerchief' | 'cap' | 'flowers' | 'helmet'
  accent: string
}

const WIDTH = 30
const HEIGHT = 44
/**
 * How many times the usual size the person being painted is: a figure closer to the viewer is drawn bigger with more
 * of the same half-size pixels, rather than with bigger pixels, so it stays as crisp as the scene behind it.
 */
let size = 1
const footX = () => Math.round(FOOT_X * size)
const footY = () => Math.round((FOOT_Y + 2) * size) - 2
/** The grid column and row of the point between the feet. */
const FOOT_X = 15
const FOOT_Y = HEIGHT - 2
const LINE = '#1c1220'
const BOOTS = '#3a2a1e'
const STEEL = '#8a8a98'

type P = readonly [number, number]

/** Grid coordinates from offsets relative to the feet, in half-size pixels, with up negative; rounded to whole pixels. */
const at = ([x, y]: P): [number, number] => [Math.round(footX() + x * size), Math.round(footY() + y * size)]

/** A rounded stroke from one point to another, for arms, legs, and poles. */
function stroke(grid: PixelGrid, from: P, to: P, width: number, color: string): void {
  const [x0, y0] = at(from)
  const [x1, y1] = at(to)
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2))
  const radius = (width * size - 1) / 2
  for (let step = 0; step <= steps; step++) {
    const x = x0 + ((x1 - x0) * step) / steps
    const y = y0 + ((y1 - y0) * step) / steps
    grid.rect(Math.round(x - radius), Math.round(y - radius), Math.round(x + radius), Math.round(y + radius), color)
  }
}

function shape(grid: PixelGrid, points: readonly P[], color: string): void {
  grid.polygon(points.map(at), color)
}

function blob(grid: PixelGrid, center: P, rx: number, ry: number, color: string): void {
  const [x, y] = at(center)
  grid.ellipse(x, y, rx * size, ry * size, color)
}

/** Where a person's limbs are in a pose: hips, shoulders, and each hand and foot, with the knee or elbow between. */
interface Body {
  /** How far the whole body rises or sinks, for bobbing in a dance or a walk. */
  lift: number
  hip: number
  nearLeg: readonly [P, P]
  farLeg: readonly [P, P]
  nearArm: readonly [P, P]
  farArm: readonly [P, P]
  sitting?: boolean
}

const SHOULDER = -19
const HIP = -11

function bodyFor(pose: FinePose, frame: number): Body {
  const stand = { nearLeg: [[1, -6], [1.5, -1]] as const, farLeg: [[-1, -6], [-1.5, -1]] as const }
  const down = { nearArm: [[1.5, -15], [1.5, -11]] as const, farArm: [[-1.5, -15], [-1.5, -11]] as const }
  switch (pose) {
    case 'walk': {
      // Four stages: a foot reaching forward, legs passing with a knee lifted, then the same with the legs swapped.
      const reaching: readonly [P, P] = [[2.5, -6], [4.5, -1]]
      const pushing: readonly [P, P] = [[-1.5, -6], [-3.5, -1]]
      const passing: readonly [P, P] = [[0.5, -6], [0.5, -1]]
      const lifted: readonly [P, P] = [[0.5, -6], [-1.5, -3]]
      const forwardArm: readonly [P, P] = [[2.5, -15], [4, -12]]
      const backArm: readonly [P, P] = [[-1.5, -15], [-3, -12]]
      const pass = frame % 2 === 1
      const nearForward = frame < 2
      return {
        lift: pass ? -1 : 0,
        hip: HIP,
        nearLeg: pass ? (nearForward ? passing : lifted) : nearForward ? reaching : pushing,
        farLeg: pass ? (nearForward ? lifted : passing) : nearForward ? pushing : reaching,
        nearArm: pass ? down.nearArm : nearForward ? backArm : forwardArm,
        farArm: pass ? down.farArm : nearForward ? forwardArm : backArm,
      }
    }
    case 'dance':
      return frame
        ? { lift: -1, hip: HIP, nearLeg: [[2.5, -7], [2, -3]], farLeg: stand.farLeg, nearArm: [[2, -16], [1, -12]], farArm: [[-2.5, -23], [-2, -28]] }
        : { lift: 0, hip: HIP, nearLeg: [[2, -6], [3, -1]], farLeg: [[-1.5, -6], [-2.5, -1]], nearArm: [[3, -23], [3.5, -28]], farArm: [[-2, -16], [-1, -12]] }
    case 'wave':
      return { lift: 0, hip: HIP, ...stand, nearArm: frame ? [[4, -21], [4, -27]] : [[4, -21], [6, -26]], farArm: down.farArm }
    case 'clap':
      return {
        lift: 0,
        hip: HIP,
        ...stand,
        nearArm: frame ? [[3, -15], [5, -17]] : [[3.5, -15], [6, -18]],
        farArm: frame ? [[2, -15], [5, -16]] : [[1.5, -15], [3.5, -15]],
      }
    case 'stretch':
      return { lift: 0, hip: HIP, ...stand, nearArm: [[2, -24], [1.5, -29]], farArm: [[-1.5, -24], [-1, -29]] }
    case 'lantern':
      return { lift: 0, hip: HIP, ...stand, nearArm: [[4, -18], [6, -23]], farArm: down.farArm }
    case 'lean':
      return { lift: 0, hip: HIP, nearLeg: [[1.5, -6], [2.5, -1]], farLeg: [[-1, -6], [-2, -1]], nearArm: [[3.5, -15], [5, -14]], farArm: down.farArm }
    case 'stir':
      // Both hands on a ladle in front, working it round: out, then back.
      return {
        lift: 0,
        hip: HIP,
        nearLeg: [[1.5, -6], [2.5, -1]],
        farLeg: [[-1, -6], [-2, -1]],
        nearArm: frame ? [[3, -15], [6, -12]] : [[3, -15], [5, -13]],
        farArm: frame ? [[2, -15], [5, -13]] : [[2, -15], [6, -12]],
      }
    case 'sit':
      return { lift: 6, hip: HIP, sitting: true, nearLeg: [[4, -5], [5, -1]], farLeg: [[3, -5], [4, -1]], nearArm: [[2, -15], [3.5, -11]], farArm: [[-1, -15], [-1, -11]] }
    default:
      return { lift: 0, hip: HIP, ...stand, ...down }
  }
}

/** Paints a background person, facing right. */
function paintPerson(outfit: FineOutfit, pose: FinePose, frame: number): PixelGrid {
  const grid = new PixelGrid(Math.ceil(WIDTH * size), Math.ceil(HEIGHT * size))
  const body = bodyFor(pose, frame)
  const up = (point: P): P => [point[0], point[1] + body.lift]
  const shoulder: P = up([0, SHOULDER])
  const hip: P = up([0, body.hip])
  const far = (color: string) => mix(color, LINE, 0.3)
  const legColor = outfit.style === 'dress' ? outfit.skin : outfit.bottom
  const leg = (limb: readonly [P, P], hipX: number, color: string, boots: string) => {
    const start: P = [hip[0] + hipX, hip[1]]
    // A seated person's thighs run forward along the seat, then the shins hang down.
    const knee = body.sitting ? up([limb[0][0], hip[1] - body.lift]) : limb[0]
    const foot = limb[1]
    stroke(grid, start, knee, 3, color)
    stroke(grid, knee, foot, 2.5, color)
    stroke(grid, foot, [foot[0] + 2, 0], 2, boots)
  }
  const arm = (limb: readonly [P, P], shoulderX: number, color: string, skin: string) => {
    const start: P = [shoulder[0] + shoulderX, shoulder[1] + 1]
    const elbow = up(limb[0])
    const hand = up(limb[1])
    stroke(grid, start, elbow, 2.5, color)
    stroke(grid, elbow, hand, 2, color)
    blob(grid, hand, 1, 1, skin)
  }

  // Behind the body: the far leg and arm, a shade darker, and a sentry's cloak.
  if (outfit.style === 'sentry') {
    shape(grid, [[shoulder[0] - 1, shoulder[1]], [shoulder[0] - 3.5, shoulder[1] + 2], [hip[0] - 5.5, -2], [hip[0] - 1, -2]], mix(outfit.bottom, LINE, 0.25))
  }
  leg(body.farLeg, -1, far(legColor), far(BOOTS))
  arm(body.farArm, -1, far(outfit.top), far(outfit.skin))

  // The torso, and below it a skirt or breeches.
  shape(grid, [[-2.5, shoulder[1]], [3, shoulder[1]], [2.5, hip[1]], [-2.5, hip[1]]], outfit.top)
  if (outfit.style === 'dress' && !body.sitting) {
    const sway = (pose === 'walk' || pose === 'dance') && frame % 2 ? 1 : 0
    shape(grid, [[-2.5, hip[1] - 1], [3, hip[1] - 1], [5 + sway, -3], [-4.5 + sway, -3]], outfit.bottom)
    // An apron over the front of the skirt.
    shape(grid, [[0.5, hip[1]], [3, hip[1]], [4.5 + sway, -4], [1 + sway, -4]], '#f4ecd8')
  } else if (outfit.style === 'dress') {
    shape(grid, [[-2.5, hip[1] - 1], [6, hip[1] - 1], [6.5, hip[1] + 3], [-2.5, hip[1] + 2]], outfit.bottom)
  }
  // A belt.
  grid.rect(...at([-2.5, hip[1] - 1]), ...at([2.5, hip[1] - 1]), outfit.style === 'sentry' ? '#5a4a3a' : '#5a3a1e')
  if (outfit.style === 'sentry') {
    // A tabard with a stripe of the fort's colours.
    shape(grid, [[-0.5, shoulder[1] + 1], [1.5, shoulder[1] + 1], [1.5, hip[1] + 3], [-0.5, hip[1] + 3]], outfit.accent)
  }

  // The near leg, over the skirt's hem when walking.
  leg(body.nearLeg, 1, legColor, BOOTS)

  // The head: skin, hair at the back and over the crown, an eye, and something on top.
  const head: P = up([0.5, -24])
  stroke(grid, [shoulder[0] + 0.5, shoulder[1]], [head[0], head[1] + 2], 2, outfit.skin)
  blob(grid, head, 3.2, 3.5, outfit.skin)
  shape(grid, [[head[0] - 3.5, head[1] - 1], [head[0] - 1, head[1] - 4], [head[0] + 3, head[1] - 3], [head[0] + 3.5, head[1] - 1.5], [head[0], head[1] - 1.5], [head[0] - 1, head[1] + 2.5], [head[0] - 3, head[1] + 2]], outfit.hair)
  grid.set(...at([head[0] + 2, head[1]]), LINE)
  grid.set(...at([head[0] + 3, head[1] + 1.5]), mix(outfit.skin, LINE, 0.25))
  switch (outfit.headwear) {
    case 'kerchief':
      shape(grid, [[head[0] - 3.5, head[1] - 1], [head[0] - 1, head[1] - 4.5], [head[0] + 3, head[1] - 3.5], [head[0] + 2.5, head[1] - 2], [head[0] - 2.5, head[1]]], outfit.accent)
      blob(grid, [head[0] - 4, head[1]], 1, 1, outfit.accent)
      break
    case 'cap':
      shape(grid, [[head[0] - 3, head[1] - 2], [head[0] - 1, head[1] - 4.5], [head[0] + 2.5, head[1] - 4], [head[0] + 3, head[1] - 2.5]], outfit.accent)
      grid.rect(...at([head[0] + 1, head[1] - 2]), ...at([head[0] + 5, head[1] - 2]), mix(outfit.accent, LINE, 0.3))
      break
    case 'flowers':
      for (const [index, [dx, dy]] of ([[-3, -2], [-1.5, -3.5], [0.5, -4], [2.5, -3]] as const).entries()) {
        grid.set(...at([head[0] + dx, head[1] + dy]), ['#ff8aa8', '#ffd84a', '#8ad8ff', '#f4ecd8'][index])
      }
      break
    case 'helmet':
      // A kettle helmet with a wide brim.
      shape(grid, [[head[0] - 3, head[1] - 1.5], [head[0] - 1.5, head[1] - 4.5], [head[0] + 2, head[1] - 4.5], [head[0] + 3, head[1] - 1.5]], STEEL)
      grid.rect(...at([head[0] - 4.5, head[1] - 1.5]), ...at([head[0] + 4.5, head[1] - 1.5]), mix(STEEL, LINE, 0.3))
      break
  }

  // The near arm on top, and what it holds.
  if (outfit.style === 'sentry') {
    // A spear: upright beside him, or slanted to lean on.
    const leaning = pose === 'lean'
    stroke(grid, leaning ? [6, -1] : [5, -1], leaning ? [4, -33] : [5, -34], 1, '#5a4030')
    shape(grid, leaning ? [[3.5, -33], [4.5, -33], [4, -36]] : [[4.5, -34], [5.5, -34], [5, -37]], '#c8ccd8')
    // A lantern: held up to look out, or hanging from the other hand.
    const lantern: P = pose === 'lantern' ? up([6.5, -21]) : up([-1.5, -8])
    grid.rect(...at([lantern[0] - 1, lantern[1]]), ...at([lantern[0] + 1, lantern[1] + 2]), '#ffd27a')
    grid.rect(...at([lantern[0] - 1, lantern[1] - 1]), ...at([lantern[0] + 1, lantern[1] - 1]), '#3a2a20')
    grid.set(...at([lantern[0], lantern[1] + 1]), '#fff4c8')
  }
  arm(body.nearArm, 1, outfit.top, outfit.skin)
  if (pose === 'stir') {
    // The long ladle, dipping down from the hands.
    const [hx, hy] = body.nearArm[1]
    stroke(grid, [hx, hy], [hx + 3 + frame, hy + 9], 1, '#5a3a24')
  }

  finish(grid)
  return grid
}

/** Light along each top edge (warm cream, unless a scene's light is given), shadow along the front, then an outline. */
function finish(grid: PixelGrid, light = '#fff2e4'): void {
  const edits: [number, number, string][] = []
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const cell = grid.get(x, y)
      if (!cell) {
        continue
      }
      if (!grid.get(x, y - 1)) {
        edits.push([x, y, mix(cell, light, light === '#fff2e4' ? 0.25 : 0.55)])
      } else if (!grid.get(x + 1, y)) {
        edits.push([x, y, mix(cell, LINE, 0.3)])
      }
    }
  }
  for (const [x, y, color] of edits) {
    grid.set(x, y, color)
  }
  const outline: [number, number, string][] = []
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      if (grid.get(x, y)) {
        continue
      }
      const neighbour = [grid.get(x + 1, y), grid.get(x - 1, y), grid.get(x, y + 1), grid.get(x, y - 1)].find((cell) => cell)
      if (neighbour) {
        outline.push([x, y, mix(neighbour, LINE, 0.8)])
      }
    }
  }
  for (const [x, y, color] of outline) {
    grid.set(x, y, color)
  }
}

/** A background person as half-size pixel rectangles relative to their feet, facing right. */
export function finePerson(outfit: FineOutfit, pose: FinePose, frame: number, scale = 1): FinePixel[] {
  size = scale
  try {
    return toFinePixels(paintPerson(outfit, pose, frame), footX(), footY())
  } finally {
    size = 1
  }
}

/**
 * A rat scurrying along a wall, facing right: a hunched grey body, a pink ear and tail, its legs alternating as it
 * runs, and its nose lifted when it stops to sniff.
 */
export function fineRat(pose: 'stand' | 'walk' | 'sniff', frame: number): FinePixel[] {
  const grid = new PixelGrid(24, 12)
  const [footX, footY] = [12, 10]
  const fur = '#4a4248'
  const pink = '#c88a8a'
  // The tail, curving out behind.
  for (let step = 0; step <= 10; step++) {
    grid.set(footX - 5 - step, footY - 2 + Math.round(Math.sin(step / 3 + frame) * 1.2), pink)
  }
  grid.ellipse(footX - 1, footY - 3, 5, 3, fur)
  const nose = pose === 'sniff' && frame ? -1 : 0
  grid.ellipse(footX + 4, footY - 4 + nose, 3, 2, fur)
  grid.set(footX + 7, footY - 4 + nose, pink)
  grid.set(footX + 4, footY - 5 + nose, '#140a0e')
  grid.rect(footX + 2, footY - 7 + nose, footX + 3, footY - 6 + nose, pink)
  const stride = pose === 'walk' ? frame % 2 : 0
  for (const x of [footX - 4 + stride, footX + 2 - stride]) {
    grid.rect(x, footY - 1, x, footY, '#2e282c')
  }
  finish(grid)
  return toFinePixels(grid, footX, footY)
}

/** A scorpion scuttling over the sand, facing right: a segmented tail curled over its back, raised when it strikes. */
export function fineScorpion(pose: 'stand' | 'walk' | 'sting', frame: number): FinePixel[] {
  const grid = new PixelGrid(24, 16)
  const [footX, footY] = [12, 14]
  const shell = '#4a2a18'
  grid.ellipse(footX, footY - 2, 4, 2, shell)
  // The tail: segments curling up and forward over the back, the sting at its tip.
  const strike = pose === 'sting' && frame ? 1 : 0
  const segments: readonly (readonly [number, number])[] = [[-4, -3], [-6, -5], [-6, -8], [-5, -10], [-3, -11]]
  for (const [index, [dx, dy]] of segments.entries()) {
    grid.ellipse(footX + dx + strike * (index > 2 ? 1 : 0), footY + dy - strike, 1.4, 1.2, index % 2 ? '#5a3420' : shell)
  }
  grid.set(footX - 1 + strike, footY - 11 - strike, '#e8c060')
  // Pincers reaching forward, and legs that step as it scuttles.
  for (const dy of [-3, -1]) {
    grid.line(footX + 3, footY + dy, footX + 6, footY + dy - 1, shell)
    grid.rect(footX + 6, footY + dy - 2, footX + 7, footY + dy - 1, '#5a3420')
  }
  const step = pose === 'walk' ? frame % 2 : 0
  for (const [index, x] of [footX - 3, footX - 1, footX + 1, footX + 3].entries()) {
    grid.line(x, footY - 1, x + ((index + step) % 2 ? 1 : -1), footY, '#2e1a10')
  }
  finish(grid)
  return toFinePixels(grid, footX, footY)
}

/**
 * A rider on horseback in silhouette against the sunset, facing right: the horse's legs step as it walks, the rider
 * sits tall with a spear, and every top edge catches the low sun.
 */
export function fineRider(walking: boolean, frame: number): FinePixel[] {
  const grid = new PixelGrid(40, 48)
  const [footX, footY] = [18, 46]
  const dark = '#1a0c12'
  grid.ellipse(footX, footY - 14, 11, 5, dark)
  grid.polygon([[footX + 7, footY - 17], [footX + 12, footY - 28], [footX + 16, footY - 26], [footX + 12, footY - 14]], dark)
  grid.polygon([[footX + 12, footY - 30], [footX + 19, footY - 26], [footX + 18, footY - 23], [footX + 11, footY - 25]], dark)
  grid.set(footX + 13, footY - 31, dark)
  const stride = walking ? [1, 0, -1, 0][frame % 4] : 0
  for (const [x, reach] of [[footX - 8, stride], [footX - 5, -stride], [footX + 5, -stride], [footX + 8, stride]] as const) {
    grid.line(x, footY - 10, x + reach, footY, dark)
  }
  grid.polygon([[footX - 10, footY - 17], [footX - 14, footY - 9], [footX - 12, footY - 6], [footX - 9, footY - 13]], dark)
  grid.rect(footX - 2, footY - 30, footX + 3, footY - 17, dark)
  grid.ellipse(footX, footY - 33, 2.5, 2.5, dark)
  grid.line(footX - 3, footY - 22, footX - 6, footY - 44, '#3a2a2a')
  grid.polygon([[footX - 6, footY - 44], [footX - 2, footY - 40], [footX - 5, footY - 39]], '#a8281e')
  finish(grid, '#ff9a4a')
  return toFinePixels(grid, footX, footY)
}

/** A horse far off on the hills, small and dark against the sky, cropping grass or walking on. */
export function fineFarHorse(walking: boolean, grazing: boolean, frame: number): FinePixel[] {
  const grid = new PixelGrid(20, 12)
  const [footX, footY] = [9, 10]
  const dark = '#2a1418'
  grid.ellipse(footX, footY - 5, 6, 2.5, dark)
  grid.polygon(grazing ? [[footX + 4, footY - 6], [footX + 9, footY - 1], [footX + 7, footY]] : [[footX + 4, footY - 6], [footX + 8, footY - 11], [footX + 9, footY - 9]], dark)
  const stride = walking ? frame % 2 : 0
  for (const [index, leg] of [footX - 4, footX - 2, footX + 2, footX + 4].entries()) {
    grid.rect(leg + ((index + stride) % 2 ? 0 : stride), footY - 3, leg + ((index + stride) % 2 ? 0 : stride), footY, dark)
  }
  grid.line(footX - 6, footY - 6, footX - 8, footY - 2, dark)
  return toFinePixels(grid, footX, footY)
}

/**
 * A cat picking its way through the ruins, facing right: padding along with its tail up, sitting, washing a paw, or
 * curled flat out in the ash.
 */
export function fineCat(pose: 'stand' | 'walk' | 'sit' | 'groom' | 'lie' | 'stretch', frame: number): FinePixel[] {
  const grid = new PixelGrid(26, 20)
  const [footX, footY] = [12, 18]
  const fur = '#2a2224'
  const ear = (x: number, y: number) => {
    grid.set(x, y - 1, fur)
    grid.set(x + 3, y - 1, fur)
  }
  if (pose === 'sit' || pose === 'groom') {
    grid.ellipse(footX, footY - 4, 4, 4, fur)
    grid.ellipse(footX + 1, footY - 10, 3, 3, fur)
    ear(footX - 1, footY - 12)
    grid.line(footX - 4, footY, footX - 8, footY - 1, fur)
    if (pose === 'groom') {
      grid.line(footX + 3, footY - 4, footX + 4, footY - 8 - frame, fur)
    }
    grid.set(footX + 2, footY - 10, '#c8b04a')
  } else if (pose === 'lie') {
    grid.ellipse(footX, footY - 2, 7, 2.5, fur)
    grid.ellipse(footX + 7, footY - 3, 2.5, 2.5, fur)
    ear(footX + 6, footY - 5)
    grid.line(footX - 7, footY - 1, footX - 11, footY, fur)
  } else {
    const stretching = pose === 'stretch'
    grid.ellipse(footX, footY - 6 + (stretching ? 1 : 0), 6, 2.5, fur)
    grid.ellipse(footX + 6, footY - 8 + (stretching ? 3 : 0), 2.5, 2.5, fur)
    ear(footX + 5, footY - 10 + (stretching ? 3 : 0))
    grid.set(footX + 7, footY - 8 + (stretching ? 3 : 0), '#c8b04a')
    const step = pose === 'walk' ? frame % 2 : 0
    for (const [index, x] of [footX - 4, footX - 2, footX + 2, footX + 4].entries()) {
      grid.line(x, footY - 4, x + ((index + step) % 2 ? 1 : -1) * (pose === 'walk' ? 1 : 0), footY, fur)
    }
    // The tail, held up in a question mark as it walks.
    grid.line(footX - 6, footY - 6, footX - 8, footY - 12, fur)
    grid.set(footX - 7, footY - 13, fur)
  }
  finish(grid, '#c8987a')
  return toFinePixels(grid, footX, footY)
}

/** A stray dog, facing right: trotting with its tail up, nose down to sniff, sitting to scratch, or wagging. */
export function fineDog(pose: 'stand' | 'walk' | 'sniff' | 'sit' | 'scratch' | 'wag', frame: number): FinePixel[] {
  const grid = new PixelGrid(30, 24)
  const [footX, footY] = [14, 22]
  const [coat, dark] = ['#5a4636', '#3a2e26']
  if (pose === 'sit' || pose === 'scratch' || pose === 'wag') {
    grid.ellipse(footX - 1, footY - 6, 5, 6, coat)
    grid.ellipse(footX + 3, footY - 13, 3.5, 3.5, coat)
    grid.polygon([[footX + 5, footY - 14], [footX + 10, footY - 12], [footX + 9, footY - 10], [footX + 5, footY - 11]], coat)
    grid.polygon([[footX + 1, footY - 16], [footX + 2, footY - 20], [footX + 4, footY - 16]], dark)
    grid.rect(footX + 2, footY - 4, footX + 3, footY, coat)
    if (pose === 'scratch') {
      grid.line(footX - 4, footY - 4, footX + 1 - frame, footY - 10, dark)
    }
    const wag = pose === 'wag' && frame ? 2 : 0
    grid.line(footX - 6, footY - 2, footX - 10, footY - 4 - wag, dark)
  } else {
    const sniffing = pose === 'sniff'
    grid.ellipse(footX, footY - 9, 8, 4, coat)
    const [hx, hy] = sniffing ? [footX + 9, footY - 5] : [footX + 9, footY - 12]
    grid.ellipse(hx, hy, 3.5, 3, coat)
    grid.polygon([[hx + 2, hy - 1], [hx + 7, hy + 1 + (sniffing ? frame : 0)], [hx + 2, hy + 2]], coat)
    grid.polygon([[hx - 2, hy - 2], [hx - 1, hy - 6], [hx + 1, hy - 2]], dark)
    const step = pose === 'walk' ? [1, 0, -1, 0][frame % 4] : 0
    for (const [index, x] of [footX - 6, footX - 4, footX + 4, footX + 6].entries()) {
      grid.line(x, footY - 6, x + (index % 2 ? step : -step), footY, index % 2 ? coat : dark)
    }
    grid.line(footX - 8, footY - 10, footX - 12, footY - 15 + (frame % 2), dark)
  }
  finish(grid, '#e8a060')
  return toFinePixels(grid, footX, footY)
}

/** A finished grid as half-size pixel rectangles, merged along each row, relative to the point between the feet. */
function toFinePixels(grid: PixelGrid, footX: number, footY: number): FinePixel[] {
  const pixels: FinePixel[] = []
  for (let y = 0; y < grid.height; y++) {
    let x = 0
    while (x < grid.width) {
      const color = grid.get(x, y)
      if (!color) {
        x++
        continue
      }
      let end = x
      while (grid.get(end + 1, y) === color) {
        end++
      }
      pixels.push([(x - footX) / 2, (y - footY - 1) / 2, (end - x + 1) / 2, 0.5, color])
      x = end + 1
    }
  }
  return pixels
}

/** A sentry on the wall at dusk: dark steel and wool, with the fort's red on his tabard. */
export const SENTRY_OUTFIT: FineOutfit = {
  style: 'sentry',
  skin: '#a87a62',
  hair: '#3a2a22',
  top: '#4a4050',
  bottom: '#2e2836',
  headwear: 'helmet',
  accent: '#a8302a',
}
