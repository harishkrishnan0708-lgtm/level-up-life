import { shade, type PixelGrid, type Ramp } from './pixel'

type Point = readonly [number, number]

/** The colours a figure is painted in, so the finer pass knows what each pixel is. */
export interface FigureColors {
  skin: Ramp
  hair: Ramp
  iris: Ramp
  lash: string
  white: string
  lips: string
  blush: string
}

/** A hand, as its top-left corner in drawing units, how many units wide it is, and its colour. */
export interface Hand {
  at: Point
  width: number
  color: string
}

const tones = ({ light, base, dark }: Ramp) => [light, base, dark]

/** A colour part of the way from `from` to `to`. */
export function mix(from: string, to: string, amount: number): string {
  const channels = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))
  const [a, b] = [channels(from), channels(to)]
  return `#${a
    .map((channel, index) => Math.round(channel + (b[index] - channel) * amount))
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`
}

/** Where the eyes sit in drawing units: their leftmost columns, and the rows from the lash line to the lower lid. */
const EYE_COLUMNS = [10, 18]
const EYE_TOP = 13
const EYE_BOTTOM = 16
const BROW_ROW = 11
const NOSE: Point = [16, 17]

/**
 * Adds the detail only a figure drawn at double detail has room for: eyes with a pupil, a ring, and two highlights;
 * a fine nose and lips; blush drawn as soft strokes; strands and a shine in the hair; fingers; boot soles; and a thin
 * rim of light down the figure's lit side. Works on any figure, from the colours it was painted in.
 */
export function refineFigure(grid: PixelGrid, colors: FigureColors, hands: readonly Hand[], feetRow: number): void {
  if (grid.detail < 2) {
    return
  }
  refineEyes(grid, colors)
  refineFace(grid, colors)
  refineHair(grid, colors.hair)
  for (const hand of hands) {
    refineHand(grid, hand)
  }
  refineSilhouette(grid, feetRow)
}

function refineEyes(grid: PixelGrid, { iris, white, lash, skin }: FigureColors): void {
  const d = grid.detail
  const irisTones = tones(iris)
  const pupil = mix(iris.dark, lash, 0.7)
  for (const left of EYE_COLUMNS) {
    const [x0, x1] = [left * d, (left + 4) * d - 1]
    const [y0, y1] = [(EYE_TOP + 1) * d, (EYE_BOTTOM + 1) * d - 1]
    // The iris is whichever columns of the eye still show its colour; a shut, narrowed, or staring eye has none.
    const columns: number[] = []
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        if (irisTones.includes(grid.pixel(x, y) ?? '')) {
          columns.push(x)
          break
        }
      }
    }
    if (columns.length < 3) {
      continue
    }
    const [first, last] = [columns[0], columns[columns.length - 1]]
    const middle = (first + last) / 2
    for (const x of columns) {
      for (let y = y0; y <= y1; y++) {
        const cell = grid.pixel(x, y)
        if (!cell || (!irisTones.includes(cell) && cell !== white)) {
          continue
        }
        const row = y - y0
        const rows = y1 - y0
        const ring = x === first || x === last
        let color = row === 0 || ring ? iris.dark : row >= rows - 1 ? iris.light : iris.base
        if (Math.abs(x + 0.5 - middle - 0.5) <= 1 && row >= 1 && row <= rows - 2) {
          color = pupil
        }
        grid.setPixel(x, y, color)
      }
    }
    // A big highlight up toward the light, and a small one low on the far side.
    grid.setPixel(first + 1, y0 + 1, white)
    grid.setPixel(first + 2, y0 + 1, white)
    grid.setPixel(first + 1, y0 + 2, white)
    grid.setPixel(last - 1, y1 - 1, white)
    // The lash line tapers: its lower edge over the iris thins to a single pixel row of shadow.
    for (const x of columns) {
      if (grid.pixel(x, EYE_TOP * d + d - 1) === lash && grid.pixel(x, y0) !== lash) {
        grid.setPixel(x, EYE_TOP * d + d - 1, mix(lash, iris.dark, 0.5))
      }
    }
    // A faint lower lid under the eye.
    for (let x = first; x <= last; x++) {
      if (tones(skin).includes(grid.pixel(x, y1 + 1) ?? '')) {
        grid.setPixel(x, y1 + 1, mix(skin.base, skin.dark, 0.35))
      }
    }
  }
}

function refineFace(grid: PixelGrid, { skin, lips, blush, hair }: FigureColors): void {
  const d = grid.detail
  // Brows thin to one pixel row, so they read as a stroke instead of a bar.
  for (let x = 8 * d; x < 24 * d; x++) {
    const y = BROW_ROW * d
    const brow = grid.pixel(x, y)
    if (brow && (brow === hair.dark || brow === skin.dark) && tones(skin).includes(grid.pixel(x, y - 1) ?? '')) {
      grid.setPixel(x, y, skin.base)
    }
  }
  // The nose: a single shadow pixel and a glint.
  const [noseX, noseY] = [NOSE[0] * d, NOSE[1] * d]
  if (grid.pixel(noseX, noseY) === skin.dark) {
    for (let y = noseY; y < noseY + d; y++) {
      for (let x = noseX; x < noseX + d; x++) {
        grid.setPixel(x, y, skin.base)
      }
    }
    grid.setPixel(noseX + d - 1, noseY + d - 1, skin.dark)
    grid.setPixel(noseX, noseY, skin.light)
  }
  for (let y = 16 * d; y < 22 * d; y++) {
    for (let x = 9 * d; x < 23 * d; x++) {
      const cell = grid.pixel(x, y)
      if (cell === lips) {
        // Lips: a thin line, with a soft lower lip only under its middle.
        const lower = grid.pixel(x, y - 1) === lips
        const middle = grid.pixel(x - 1, y) === lips && grid.pixel(x + 1, y) === lips
        grid.setPixel(x, y, lower ? (middle ? mix(lips, skin.base, 0.55) : skin.base) : lips)
      } else if (cell === blush) {
        // Blush as soft diagonal strokes.
        grid.setPixel(x, y, (x + y) % 3 === 0 ? shade(blush, -0.08) : mix(blush, skin.base, 0.45))
      }
    }
  }
}

function refineHair(grid: PixelGrid, hair: Ramp): void {
  const strand = mix(hair.base, hair.dark, 0.55)
  const glint = mix(hair.light, '#ffffff', 0.45)
  for (let y = 0; y < grid.pixelHeight; y++) {
    for (let x = 0; x < grid.pixelWidth; x++) {
      const cell = grid.pixel(x, y)
      // Strands combed down the hair: a thin darker line every few pixels.
      if (cell === hair.base && x % 4 === 1 && grid.pixel(x, y - 1) !== null) {
        grid.setPixel(x, y, strand)
      }
      // The shine band: its lower pixels catch more light, with a bright glint here and there.
      if (cell === hair.light && grid.pixel(x, y + 1) !== hair.light && x % 7 === 3) {
        grid.setPixel(x, y, glint)
      }
    }
  }
}

function refineHand(grid: PixelGrid, { at: [handX, handY], width, color }: Hand): void {
  const d = grid.detail
  const [x0, y0] = [handX * d, handY * d]
  const right = x0 + width * d - 1
  const crease = shade(color, -0.18)
  for (let x = x0 + 1; x < right; x += 2) {
    // Gaps between the fingers, across the lower half of the hand.
    for (let y = y0 + d; y < y0 + 2 * d; y++) {
      if (grid.pixel(x, y) === color || grid.pixel(x, y) === shade(color, 0.15)) {
        grid.setPixel(x, y, crease)
      }
    }
  }
  // Knuckles catch the light.
  if (grid.pixel(x0, y0) !== null) {
    grid.setPixel(x0 + 1, y0, shade(color, 0.15))
  }
}

/** A thin rim of light down every left edge and shadow down every right one, and a dark sole under each boot. */
function refineSilhouette(grid: PixelGrid, feetRow: number): void {
  const d = grid.detail
  const edits: [number, number, string][] = []
  for (let y = 0; y < grid.pixelHeight; y++) {
    for (let x = 0; x < grid.pixelWidth; x++) {
      const cell = grid.pixel(x, y)
      if (!cell) {
        continue
      }
      if (y === feetRow * d + d - 1) {
        edits.push([x, y, shade(cell, -0.35)])
      } else if (grid.pixel(x - 1, y) === null) {
        edits.push([x, y, shade(cell, 0.14)])
      } else if (grid.pixel(x + 1, y) === null) {
        edits.push([x, y, shade(cell, -0.16)])
      }
    }
  }
  for (const [x, y, color] of edits) {
    grid.setPixel(x, y, color)
  }
}
