/** A tiny pixel-art canvas: a grid of colours (or empty cells) that drawings are painted onto. */

export type Cell = string | null

/** Picks a colour for a pixel, or null to leave it untouched. Lets shapes shade themselves by position. */
export type Paint = string | ((x: number, y: number) => string | null)

export class PixelGrid {
  /** Size in drawing units, which every drawing method works in. */
  readonly width: number
  readonly height: number
  /**
   * How many real pixels across each drawing unit is. At 2, a drawing keeps its coordinates but its curves, slopes,
   * and outlines come out in pixels half the size, to sit in a scene painted at double detail.
   */
  readonly detail: number
  /** The real pixels, `pixelWidth` to a row. */
  readonly cells: Cell[]

  constructor(width: number, height = width, detail = 1) {
    this.width = width
    this.height = height
    this.detail = detail
    this.cells = Array.from({ length: width * height * detail * detail }, () => null)
  }

  get pixelWidth(): number {
    return this.width * this.detail
  }

  get pixelHeight(): number {
    return this.height * this.detail
  }

  /** An empty grid of the same size and detail. */
  blank(): PixelGrid {
    return new PixelGrid(this.width, this.height, this.detail)
  }

  /** One real pixel, for work on the finished picture rather than drawing in units. */
  pixel(x: number, y: number): Cell {
    return x >= 0 && y >= 0 && x < this.pixelWidth && y < this.pixelHeight ? this.cells[y * this.pixelWidth + x] : null
  }

  setPixel(x: number, y: number, color: Cell): void {
    if (x >= 0 && y >= 0 && x < this.pixelWidth && y < this.pixelHeight) {
      this.cells[y * this.pixelWidth + x] = color
    }
  }

  /** The real pixels covering one drawing unit. */
  private *unitPixels(x: number, y: number): Generator<[number, number]> {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) {
      return
    }
    for (let dy = 0; dy < this.detail; dy++) {
      for (let dx = 0; dx < this.detail; dx++) {
        yield [x * this.detail + dx, y * this.detail + dy]
      }
    }
  }

  /** The colour of a drawing unit: its first painted pixel, as a curve may only cover part of it. */
  get(x: number, y: number): Cell {
    for (const [px, py] of this.unitPixels(x, y)) {
      const cell = this.pixel(px, py)
      if (cell) {
        return cell
      }
    }
    return null
  }

  set(x: number, y: number, paint: Paint): void {
    const color = typeof paint === 'string' ? paint : paint(x, y)
    if (color) {
      for (const [px, py] of this.unitPixels(x, y)) {
        this.setPixel(px, py, color)
      }
    }
  }

  /** Empties a drawing unit. */
  clear(x: number, y: number): void {
    for (const [px, py] of this.unitPixels(x, y)) {
      this.setPixel(px, py, null)
    }
  }

  /** Recolours a pixel only if it currently has one of the given colours, for adding detail inside a shape. */
  recolor(x: number, y: number, color: string, within: readonly string[]): void {
    for (const [px, py] of this.unitPixels(x, y)) {
      const current = this.pixel(px, py)
      if (current && within.includes(current)) {
        this.setPixel(px, py, color)
      }
    }
  }

  /**
   * Fills every real pixel whose centre passes `inside`, between the given bounds in drawing units. The paint is
   * chosen by the drawing unit the pixel lies in, so shapes shade the same at any detail.
   */
  private fillWhere(x0: number, y0: number, x1: number, y1: number, inside: (x: number, y: number) => boolean, paint: Paint): void {
    const d = this.detail
    for (let py = Math.floor(y0) * d; py < (Math.ceil(y1) + 1) * d; py++) {
      for (let px = Math.floor(x0) * d; px < (Math.ceil(x1) + 1) * d; px++) {
        if (px < 0 || py < 0 || px >= this.pixelWidth || py >= this.pixelHeight || !inside((px + 0.5) / d, (py + 0.5) / d)) {
          continue
        }
        const color = typeof paint === 'string' ? paint : paint(Math.floor(px / d), Math.floor(py / d))
        if (color) {
          this.setPixel(px, py, color)
        }
      }
    }
  }

  /** Fills every pixel whose centre lies inside the ellipse. */
  ellipse(cx: number, cy: number, rx: number, ry: number, paint: Paint): void {
    this.fillWhere(cx - rx, cy - ry, cx + rx, cy + ry, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, paint)
  }

  /** Fills a rectangle; both corners are included. */
  rect(x0: number, y0: number, x1: number, y1: number, paint: Paint): void {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        this.set(x, y, paint)
      }
    }
  }

  /**
   * Draws a line one drawing unit thick (Bresenham's algorithm). At higher detail it steps in real pixels, so slopes
   * are smooth. Ends are rounded to whole pixels, or the walk could never land on them.
   */
  line(fromX: number, fromY: number, toX: number, toY: number, paint: Paint): void {
    const d = this.detail
    const [x0, y0, x1, y1] = [fromX, fromY, toX, toY].map((value) => Math.round(value) * d)
    const dx = Math.abs(x1 - x0)
    const dy = -Math.abs(y1 - y0)
    const stepX = x0 < x1 ? 1 : -1
    const stepY = y0 < y1 ? 1 : -1
    let error = dx + dy
    let x = x0
    let y = y0
    for (;;) {
      const color = typeof paint === 'string' ? paint : paint(Math.floor(x / d), Math.floor(y / d))
      if (color) {
        for (let by = 0; by < d; by++) {
          for (let bx = 0; bx < d; bx++) {
            this.setPixel(x + bx, y + by, color)
          }
        }
      }
      if (x === x1 && y === y1) {
        return
      }
      const doubled = 2 * error
      if (doubled >= dy) {
        error += dy
        x += stepX
      }
      if (doubled <= dx) {
        error += dx
        y += stepY
      }
    }
  }

  /** Fills every pixel whose centre lies inside the polygon. */
  polygon(points: readonly (readonly [number, number])[], paint: Paint): void {
    const ys = points.map(([, y]) => y)
    const xs = points.map(([x]) => x)
    this.fillWhere(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y) => insidePolygon(x, y, points), paint)
  }

  /**
   * Outlines every shape: each empty pixel touching a filled one becomes a much darker version of that neighbour's colour,
   * so outlines are tinted to match what they edge rather than flat black, or one `color` all the way round.
   */
  outline(color?: string): void {
    const edges: [number, number, string][] = []
    for (let y = 0; y < this.pixelHeight; y++) {
      for (let x = 0; x < this.pixelWidth; x++) {
        if (this.pixel(x, y) !== null) {
          continue
        }
        const neighbour = [this.pixel(x + 1, y), this.pixel(x - 1, y), this.pixel(x, y + 1), this.pixel(x, y - 1)].find((cell) => cell !== null)
        if (neighbour) {
          edges.push([x, y, color ?? shade(neighbour, -0.58)])
        }
      }
    }
    for (const [x, y, color] of edges) {
      this.setPixel(x, y, color)
    }
  }
}

function insidePolygon(x: number, y: number, points: readonly (readonly [number, number])[]): boolean {
  let inside = false
  for (let index = 0, previous = points.length - 1; index < points.length; previous = index++) {
    const [xi, yi] = points[index]
    const [xj, yj] = points[previous]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside
    }
  }
  return inside
}

function toChannels(hex: string): number[] {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))
}

/** Mixes a colour toward white (positive amount) or black (negative amount). */
export function shade(hex: string, amount: number): string {
  const target = amount < 0 ? 0 : 255
  return `#${toChannels(hex)
    .map((channel) => Math.round(channel + (target - channel) * Math.abs(amount)))
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`
}

/** Three tones of one colour for simple pixel shading: a highlight, the base, and a shadow. */
export interface Ramp {
  light: string
  base: string
  dark: string
}

export function ramp(base: string, lift = 0.25, drop = 0.35): Ramp {
  return { light: shade(base, lift), base, dark: shade(base, -drop) }
}

/** Shades a shape lit from the left: a thin highlight on its left edge and a band of shadow down its right side. */
export function litFromLeft(colors: Ramp, centerX: number, halfWidth: number): (x: number, y: number) => string {
  return (x) => {
    const offset = (x + 0.5 - centerX) / halfWidth
    if (offset < -0.78) {
      return colors.light
    }
    return offset > 0.5 ? colors.dark : colors.base
  }
}

/** A copy of the grid with every filled pixel in one colour: a silhouette, for things not yet discovered. */
export function silhouette(grid: PixelGrid, color: string): PixelGrid {
  const shadow = grid.blank()
  grid.cells.forEach((cell, index) => {
    if (cell) {
      shadow.cells[index] = color
    }
  })
  return shadow
}

export interface PixelRun {
  x: number
  y: number
  width: number
  color: string
}

/** Merges neighbouring same-colour pixels in each row, so the grid draws with far fewer SVG rectangles. */
export function toRuns(grid: PixelGrid): PixelRun[] {
  const runs: PixelRun[] = []
  for (let y = 0; y < grid.pixelHeight; y++) {
    let x = 0
    while (x < grid.pixelWidth) {
      const color = grid.pixel(x, y)
      if (!color) {
        x++
        continue
      }
      let width = 1
      while (grid.pixel(x + width, y) === color) {
        width++
      }
      runs.push({ x, y, width, color })
      x += width
    }
  }
  return runs
}
