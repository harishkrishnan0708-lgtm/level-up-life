import { PixelGrid, shade } from './pixel'

/** The night market is painted at half the scene's size: each pixel covers 2×2 units of the 400×360 scene. */
export const MARKET_WIDTH = 200
export const MARKET_HEIGHT = 180
export const MARKET_PIXEL = 2
/**
 * The market is laid out in those 200×180 drawing units, but painted at double detail, two real pixels to a unit, to
 * match the story scenes: every real pixel is one unit of the 400×360 scene.
 */
export const MARKET_DETAIL = 2

type Point = readonly [number, number]

/** A repeatable 0–1 noise for a real pixel, for texture finer than a drawing unit. */
function grain(x: number, y: number): number {
  return ((((x * 73856093) ^ (y * 19349663)) >>> 0) % 1000) / 1000
}

/** An ordered-dither threshold for a real pixel, 0 to 1, so two colours blend smoothly with no hard line. */
function dither(x: number, y: number): number {
  const matrix = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
  return (matrix[(y % 4) * 4 + (x % 4)] + 0.5) / 16
}

/** Mixes two colours, `amount` of the way from the first to the second. */
function blend(from: string, to: string, amount: number): string {
  const channels = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))
  const [a, b] = [channels(from), channels(to)]
  return `#${a.map((channel, index) => Math.round(channel + (b[index] - channel) * amount).toString(16).padStart(2, '0')).join('')}`
}

/**
 * Paints every real pixel in a box given in drawing units, choosing each colour by its real-pixel position: for
 * textures (wood grain, plaster, stone joints) finer than a drawing unit. Return null to leave a pixel alone.
 */
function finely(grid: PixelGrid, x0: number, y0: number, x1: number, y1: number, paint: (px: number, py: number) => string | null): void {
  const d = grid.detail
  for (let py = Math.round(y0 * d); py < Math.round((y1 + 1) * d); py++) {
    for (let px = Math.round(x0 * d); px < Math.round((x1 + 1) * d); px++) {
      const color = paint(px, py)
      if (color) {
        grid.setPixel(px, py, color)
      }
    }
  }
}

/** A smooth sky: colour stops in drawing units, dithered between at every real pixel so it never bands. */
function skyAt(stops: readonly (readonly [number, string])[], d: number): (px: number, py: number) => string {
  return (px, py) => {
    const y = py / d
    let index = 0
    while (index < stops.length - 2 && y >= stops[index + 1][0]) {
      index++
    }
    const [[from, a], [to, b]] = [stops[index], stops[index + 1] ?? stops[index]]
    const t = to === from ? 0 : Math.min(1, Math.max(0, (y - from) / (to - from)))
    const step = t * 4
    const low = Math.floor(step)
    return blend(a, b, (low + (step - low > dither(px, py) ? 1 : 0)) / 4)
  }
}

/** A repeatable scatter for texture: true for roughly one pixel in `every`. */
export function speckle(x: number, y: number, every: number): boolean {
  return (((x * 73856093) ^ (y * 19349663)) >>> 0) % every === 0
}

/**
 * Colour bands along one axis, each starting at its position. The two pixels either side of a boundary are dithered
 * in a checkerboard, which is how pixel art blends without gradients.
 */
export function bands(stops: readonly (readonly [number, string])[], axis: 'x' | 'y' = 'y'): (x: number, y: number) => string {
  return (x, y) => {
    const along = axis === 'y' ? y : x
    let index = 0
    while (index + 1 < stops.length && along >= stops[index + 1][0]) {
      index++
    }
    const checker = (x + y) % 2 === 0
    const next = stops[index + 1]
    if (next && along === next[0] - 1 && checker) {
      return next[1]
    }
    if (index > 0 && along === stops[index][0] && checker) {
      return stops[index - 1][1]
    }
    return stops[index][1]
  }
}

/** Copies a sprite's real pixels onto a bigger grid at the same detail, optionally flipped left to right. */
function stamp(target: PixelGrid, sprite: PixelGrid, left: number, top: number, flipped = false): void {
  const d = target.detail
  for (let y = 0; y < sprite.pixelHeight; y++) {
    for (let x = 0; x < sprite.pixelWidth; x++) {
      const color = sprite.pixel(x, y)
      if (color) {
        target.setPixel(left * d + (flipped ? sprite.pixelWidth - 1 - x : x), top * d + y, color)
      }
    }
  }
}

/** A two-pixel-thick beam of timber. */
function beam(grid: PixelGrid, x0: number, y0: number, x1: number, y1: number, color: string): void {
  grid.line(x0, y0, x1, y1, color)
  if (x0 === x1) {
    grid.line(x0 + 1, y0, x1 + 1, y1, color)
  } else {
    grid.line(x0, y0 + 1, x1, y1 + 1, color)
  }
}

// ── Time of day ─────────────────────────────────────────────────────────────

/** The market follows the phone's clock: dawn, day with the sun crossing the sky, dusk, then night. */
export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night'

export function dayPhase(hour: number): DayPhase {
  if (hour >= 5 && hour < 7) {
    return 'dawn'
  }
  if (hour >= 7 && hour < 18) {
    return 'day'
  }
  return hour >= 18 && hour < 20 ? 'dusk' : 'night'
}

/** Lamps, lit windows, and fog belong to the dark hours. */
export const isLamplit = (phase: DayPhase) => phase !== 'day'

/**
 * Everything is drawn in night colours, then lit for the time of day: a gamma below 1 lifts dark colours far more than
 * bright ones, so shadows open up without washing out, and the tint warms dawn and dusk.
 */
const LIGHTING: Record<DayPhase, { gamma: number; tint: readonly [number, number, number] }> = {
  night: { gamma: 1, tint: [1, 1, 1] },
  dawn: { gamma: 0.78, tint: [1.04, 0.94, 0.98] },
  day: { gamma: 0.58, tint: [1, 1, 1.03] },
  dusk: { gamma: 0.8, tint: [1.1, 0.88, 0.78] },
}

export function relight(color: string, phase: DayPhase): string {
  if (phase === 'night') {
    return color
  }
  const { gamma, tint } = LIGHTING[phase]
  return `#${[1, 3, 5]
    .map((start, channel) => {
      const value = parseInt(color.slice(start, start + 2), 16) / 255
      return Math.min(255, Math.round(255 * value ** gamma * tint[channel]))
        .toString(16)
        .padStart(2, '0')
    })
    .join('')}`
}

export function relightGrid(grid: PixelGrid, phase: DayPhase): void {
  grid.cells.forEach((color, index) => {
    if (color) {
      grid.cells[index] = relight(color, phase)
    }
  })
}

export const SKIES: Record<DayPhase, readonly (readonly [number, string])[]> = {
  night: [[0, '#0b0a17'], [22, '#110e1f'], [38, '#191326'], [50, '#231725'], [60, '#2f1b20']],
  dawn: [[0, '#2c2a52'], [16, '#4a3a66'], [28, '#7a4a6e'], [38, '#b0606a'], [46, '#e08a6a'], [54, '#f4b47a']],
  day: [[0, '#3a78c8'], [14, '#4a88d0'], [26, '#5c98d8'], [38, '#74aae0'], [50, '#90bee6']],
  dusk: [[0, '#1c1838'], [14, '#36264e'], [26, '#5e3456'], [36, '#9a4450'], [44, '#d0623e'], [52, '#f08a3a']],
}

// ── The far side of the street: a row of houses, the sky above, cobbles below ──

/** The houses across the street: left edge, right edge, wall top, roof shape, wall colour. */
const FAR_HOUSES = [
  [0, 30, 52, 'gable', '#2a1f24'],
  [30, 52, 60, 'flat', '#241c26'],
  [52, 78, 48, 'gable', '#2e2228'],
  [78, 96, 56, 'flat', '#26202a'],
  [96, 122, 46, 'gable', '#2a1e22'],
  [122, 146, 54, 'gable', '#2c2026'],
  [146, 170, 50, 'flat', '#241c22'],
  [170, 200, 58, 'gable', '#2a2026'],
] as const

/** Where the far houses meet the pavement, and where the walkers' feet are. */
export const FAR_STREET_LINE = 100

const MOON: Point = [140, 9]
const BRIGHT_STARS: Point[] = [[58, 16], [150, 34]]
const CLOUDS: Point[] = [[62, 14], [118, 26]]

/** A sun or moon behind a dithered halo; only fills sky, so it sinks behind the rooftops. */
export function orb(grid: PixelGrid, [cx, cy]: Point, radius: number, face: string, halo: string): void {
  const open = new Set<number>()
  grid.cells.forEach((cell, index) => {
    if (!cell) {
      open.add(index)
    }
  })
  const sky = (paint: (x: number, y: number) => string | null) => (x: number, y: number) => (open.has(y * grid.width + x) ? paint(x, y) : null)
  grid.ellipse(cx, cy, radius + 4.5, radius + 4.5, sky((x, y) => ((x + y) % 2 === 0 ? halo : null)))
  grid.ellipse(cx, cy, radius + 2, radius + 2, sky(() => halo))
  grid.ellipse(cx, cy, radius, radius, sky(() => face))
}

/** Where the sun is at a given hour of daylight: rising on the left, high at noon, setting on the right. */
export function sunPosition(hour: number): Point {
  const progress = Math.min(1, Math.max(0, (hour - 7) / 11))
  return [Math.round(52 + 96 * progress), Math.round(40 - 30 * Math.sin(Math.PI * progress))]
}

/** A sun or moon in real pixels: a dithered halo fading out round a round face. */
function fineOrb(grid: PixelGrid, [cx, cy]: Point, radius: number, face: string, halo: string, haloReach: number): void {
  const d = grid.detail
  finely(grid, cx - radius - haloReach, cy - radius - haloReach, cx + radius + haloReach, cy + radius + haloReach, (px, py) => {
    const distance = Math.hypot((px + 0.5) / d - cx, (py + 0.5) / d - cy)
    if (distance <= radius) {
      return face
    }
    const fade = 1 - (distance - radius) / haloReach
    return fade > 0 && fade * 0.85 > dither(px, py) ? blend(grid.pixel(px, py) ?? halo, halo, 0.6) : null
  })
}

function paintSkyObjects(grid: PixelGrid, phase: DayPhase, hour: number): void {
  const d = grid.detail
  if (phase === 'night' || phase === 'dusk' || phase === 'dawn') {
    // Stars, many faint ones at night and a couple of bright ones with little crosses of light.
    const count = phase === 'night' ? 90 : 10
    for (let index = 0; index < count; index++) {
      const [px, py] = [(index * 97 + 13) % (MARKET_WIDTH * d), (index * 41 + 7) % (FAR_STREET_LINE * d - 40)]
      grid.setPixel(px, py, phase === 'night' ? (index % 5 ? '#6a6478' : '#c8c2d8') : '#c8b8d8')
    }
  }
  if (phase === 'night') {
    for (const [x, y] of BRIGHT_STARS) {
      const [px, py] = [x * d, y * d]
      grid.setPixel(px, py, '#f4f0e0')
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]] as const) {
        grid.setPixel(px + dx, py + dy, Math.abs(dx) + Math.abs(dy) > 1 ? '#3a3650' : '#8a84a0')
      }
    }
    const [moonX, moonY] = MOON
    fineOrb(grid, MOON, 6.5, '#e6dfcc', '#2a2640', 7)
    finely(grid, moonX - 7, moonY - 7, moonX + 7, moonY + 7, (px, py) => {
      const [x, y] = [(px + 0.5) / d - moonX, (py + 0.5) / d - moonY]
      if (Math.hypot(x, y) > 6.5) {
        return null
      }
      // Grey seas on the moon's face, and its shadowed lower edge.
      const sea = Math.hypot(x + 2, y + 1.5) < 2 || Math.hypot(x - 1.5, y - 2) < 1.6 || Math.hypot(x - 2.5, y + 2.5) < 1
      return x + y > 4 ? '#bdb4a0' : sea ? '#c9c1ad' : null
    })
  } else if (phase === 'day') {
    fineOrb(grid, sunPosition(hour), 5, '#fff6d8', '#c8e4f8', 6)
    for (const [cx, cy] of CLOUDS) {
      // A fluffy cloud: round puffs lit on top, shadowed underneath.
      for (const [dx, dy, rx, ry] of [[0, 0, 9, 3.5], [-3, -2, 5, 3.5], [4, -1, 4, 3], [-7, 1, 3.5, 2.5], [7, 1, 3.5, 2.5]] as const) {
        grid.ellipse(cx + dx, cy + dy, rx, ry, (_x, y) => (y > cy + 1 ? '#d4e2ee' : y < cy - 2 ? '#ffffff' : '#f4f8fc'))
      }
    }
  } else {
    // Dawn rises behind the left-hand roofs; dusk sets behind the right-hand ones.
    fineOrb(grid, phase === 'dawn' ? [58, 46] : [142, 48], 7, phase === 'dawn' ? '#ffe0a8' : '#ff9a4a', phase === 'dawn' ? '#f8c890' : '#e8743a', 10)
  }
}

export function paintFarStreet(phase: DayPhase = 'night', hour = 0): PixelGrid {
  const grid = new PixelGrid(MARKET_WIDTH, MARKET_HEIGHT, MARKET_DETAIL)
  const d = MARKET_DETAIL
  const litWindows: Point[] = []
  const share = { night: 3, dusk: 4, dawn: 9, day: 0 }[phase]

  // ── The sky first, in the phase's colours, and the sun, moon, stars, and clouds in it ──
  const sky = skyAt(SKIES[phase], d)
  finely(grid, 0, 0, MARKET_WIDTH - 1, FAR_STREET_LINE, sky)
  paintSkyObjects(grid, phase, hour)

  // ── The houses across the street: plaster between dark timbers, tiled roofs and chimneys, small windows, doors ──
  const houses = new PixelGrid(MARKET_WIDTH, MARKET_HEIGHT, MARKET_DETAIL)
  // The chapel spire behind the middle house, with a cross and a slit of a window.
  houses.polygon([[106, 36], [109, 18], [112, 36]], (x) => (x < 109 ? '#241a20' : '#1a1216'))
  houses.rect(108, 14, 109, 17, '#2a2026')
  houses.rect(107, 15, 110, 15, '#2a2026')
  for (const [left, right, top, roof, wall] of FAR_HOUSES) {
    finely(houses, left, top, right - 1, FAR_STREET_LINE - 1, (px, py) => {
      const [x, y] = [px / d, py / d]
      // Timber framing: posts, a rail under each floor, and a diagonal brace.
      const post = (px - left * d) % 16 < 2 || px >= right * d - 2
      const rail = (py - top * d) % 24 < 2
      const brace = Math.abs(((px - left * d) % 16) - ((py - top * d) % 24) * 0.66) < 1 && (py - top * d) % 24 > 2
      if (post || rail || brace) {
        return grain(px, py) < 0.3 ? '#1a1214' : '#140e10'
      }
      return grain(px, py) < 0.08 ? shade(wall, 0.12) : grain(py, px) < 0.06 ? shade(wall, -0.08) : y < top + 2 && x > left ? shade(wall, -0.15) : wall
    })
    if (roof === 'gable') {
      houses.polygon([[left - 1, top + 1], [(left + right) / 2, top - 10], [right + 1, top + 1]], (x) => (x < (left + right) / 2 ? '#241a1e' : '#1a1216'))
      finely(houses, left - 1, top - 10, right + 1, top + 1, (px, py) => {
        const cell = houses.pixel(px, py)
        // Rows of tiles across the roof.
        return cell && (py % 4 === 0 || (px + Math.floor(py / 4) * 3) % 6 === 0) ? shade(cell, -0.25) : null
      })
      // A chimney on the high side.
      const chimney = Math.round(left + (right - left) * 0.7)
      houses.rect(chimney, top - 8, chimney + 2, top - 2, '#2a2026')
      houses.rect(chimney - 1, top - 9, chimney + 3, top - 8, '#1a1216')
    } else {
      houses.rect(left, top - 2, right - 1, top - 1, '#1a1216')
      for (let x = left; x < right; x += 4) {
        houses.rect(x, top - 4, x + 1, top - 3, '#1a1216')
      }
    }
    for (let y = top + 6; y < FAR_STREET_LINE - 12; y += 12) {
      for (let x = left + 4; x < right - 5; x += 8) {
        // A small window: a dark frame, a sill underneath, a cross of glazing bars.
        houses.rect(x, y, x + 2, y + 3, '#120c10')
        finely(houses, x, y + 4, x + 2, y + 4, (_px, py) => (py % 2 === 0 ? '#3a2c2a' : null))
        if (share && speckle(x, y, share)) {
          litWindows.push([x, y])
        }
      }
    }
    // An arched door.
    const middle = Math.floor((left + right) / 2)
    houses.rect(middle - 2, FAR_STREET_LINE - 7, middle + 2, FAR_STREET_LINE - 1, '#120a0c')
    houses.ellipse(middle + 0.5, FAR_STREET_LINE - 7, 2.5, 2, '#120a0c')
    finely(houses, middle - 2, FAR_STREET_LINE - 6, middle + 2, FAR_STREET_LINE - 1, (px) => (px % 3 === 0 ? '#1e1214' : null))
  }
  for (let index = 0; index < houses.cells.length; index++) {
    if (houses.cells[index]) {
      grid.cells[index] = houses.cells[index]
    }
  }

  // ── The pavement, then cobbles in perspective: rows deepen toward the viewer and the joints fan out from the middle ──
  finely(grid, 0, FAR_STREET_LINE, MARKET_WIDTH - 1, FAR_STREET_LINE + 2, (px, py) => (px % 14 === 0 ? '#1e1816' : py === FAR_STREET_LINE * d ? '#3a322c' : '#2a2420'))
  const groundStops = [[FAR_STREET_LINE + 3, '#2c2622'], [125, '#26201c'], [145, '#201b18'], [162, '#1a1613'], [MARKET_HEIGHT, '#161210']] as const
  const ground = skyAt(groundStops, d)
  const stoneTones = [-0.14, -0.06, 0, 0.07]
  let rowTop = (FAR_STREET_LINE + 3) * d
  for (let row = 0; rowTop < MARKET_HEIGHT * d; row++) {
    const rowHeight = 3 + Math.floor(row * 0.9)
    const stagger = row % 2 ? 0.5 : 0
    const stone = (px: number) => Math.floor((px - MARKET_WIDTH) / (rowHeight * 2.6) + stagger)
    const top = rowTop
    for (let py = top; py < Math.min(top + rowHeight, MARKET_HEIGHT * d); py++) {
      for (let px = 0; px < MARKET_WIDTH * d; px++) {
        const base = ground(px, py)
        if (py === top + rowHeight - 1 || stone(px) !== stone(px - 1)) {
          grid.setPixel(px, py, shade(base, -0.32))
          continue
        }
        // Each stone a little lighter or darker than its neighbours, rounded at its corners, worn lighter on top.
        const tone = stoneTones[(((stone(px) * 7 + row * 13) % 4) + 4) % 4]
        const corner = py === top && (stone(px) !== stone(px - 2) || stone(px) !== stone(px + 2))
        grid.setPixel(px, py, corner ? shade(base, -0.2) : shade(base, tone + (py === top && rowHeight > 3 ? 0.1 : 0) + (grain(px, py) < 0.05 ? 0.05 : 0)))
      }
    }
    rowTop += rowHeight
  }

  relightGrid(grid, phase)
  for (const [x, y] of litWindows) {
    // Lamplight in the window, with a cross of glazing bars and a bright corner.
    grid.rect(x, y, x + 2, y + 3, '#d89048')
    finely(grid, x, y, x + 2, y + 3, (px, py) => (px === x * d + 3 || py === y * d + 4 ? '#7a4a24' : px === x * d && py === y * d ? '#ffc070' : null))
  }
  return grid
}

// ── The near side: timber houses, the lantern string, Wick's stall ──────────

/** The house on the left; the right one is the same house flipped. */
function paintHouse(): PixelGrid {
  const house = new PixelGrid(55, MARKET_HEIGHT, MARKET_DETAIL)
  const wall = bands([[0, '#1f1612'], [13, '#271b15'], [27, '#30221a']], 'x')
  house.polygon([[0, 9], [39, 22], [39, 180], [0, 180]], wall)
  // Rough plaster: flecks, and faint cracks running through it.
  finely(house, 0, 9, 39, 179, (px, py) => {
    const cell = house.pixel(px, py)
    if (!cell) {
      return null
    }
    return grain(px, py) < 0.08 ? shade(cell, 0.12) : grain(py, px) < 0.05 ? shade(cell, -0.12) : null
  })
  // The roof: shingles in overlapping rows, the eave's edge catching the light.
  house.polygon([[0, 0], [50, 18], [39, 25], [0, 13]], (_x, y) => (y % 3 === 0 ? '#1d1411' : '#120c0b'))
  finely(house, 0, 0, 50, 25, (px, py) => {
    const cell = house.pixel(px, py)
    const onRoof = cell === '#1d1411' || cell === '#120c0b'
    return onRoof && (px + Math.floor(py / 3) * 4) % 8 === 0 ? '#0a0606' : null
  })
  house.line(0, 13, 39, 25, '#3a2a1e')

  // Timber framing: heavy beams with a grain running along them and a lighter edge where the light falls.
  const timber = (x0: number, y0: number, x1: number, y1: number) => {
    beam(house, x0, y0, x1, y1, '#140d0a')
    house.line(x0, y0, x1, y1, '#24180f')
  }
  timber(0, 35, 39, 43)
  timber(0, 80, 39, 84)
  timber(0, 125, 39, 127)
  timber(13, 16, 13, 179)
  timber(27, 20, 27, 179)
  timber(0, 37, 13, 80)
  timber(27, 45, 38, 84)
  finely(house, 0, 16, 39, 179, (px, py) => {
    const cell = house.pixel(px, py)
    return cell === '#140d0a' && grain(px, Math.floor(py / 3)) < 0.25 ? '#1c120d' : null
  })

  // An unlit upstairs window with a little flower box, and the door with firelight leaking round it.
  house.rect(15, 95, 24, 107, '#1a110c')
  house.rect(19, 95, 20, 107, '#2a1c14')
  house.rect(14, 108, 25, 110, '#3a2818')
  for (const [x, color] of [[16, '#a8302a'], [19, '#e8c040'], [22, '#a8302a']] as const) {
    house.ellipse(x, 107.5, 1.2, 1.2, color)
  }
  house.rect(15, 141, 26, 179, '#0d0806')
  finely(house, 15, 141, 25, 179, (px) => ((px - 30) % 5 === 0 ? '#160d08' : null))
  house.rect(26, 142, 26, 179, '#c08040')
  finely(house, 26, 142, 26, 179, (px, py) => (px % 2 === 1 && grain(px, py) < 0.4 ? '#ffb456' : null))
  for (const y of [152, 164]) {
    house.rect(16, y, 22, y, '#3a3a40')
  }
  house.ellipse(23.5, 160, 0.8, 0.8, '#c8a040')

  // The bracket and the board of a hanging sign; the picture on it is added after flipping.
  house.rect(39, 52, 53, 53, '#2a1e15')
  house.line(41, 53, 47, 49, '#2a1e15')
  house.rect(45, 54, 45, 55, '#3d2c1f')
  house.rect(50, 54, 50, 55, '#3d2c1f')
  house.rect(41, 56, 54, 66, '#1a110c')
  house.rect(42, 57, 53, 65, '#3b2a1d')
  finely(house, 42, 57, 53, 65, (px, py) => (py % 4 === 0 && grain(px, py) < 0.5 ? '#33241a' : null))
  return house
}

/** Where the lanterns hang on the string across the street. */
export const STRING_LANTERN_SPOTS: Point[] = [0.12, 0.28, 0.44, 0.6, 0.76, 0.9].map((t) => [
  Math.round(37 + 125 * t),
  Math.round(15 + 45 * t * (1 - t)),
])

/** Lit house windows (left, top, width, height, glass), mirrored onto the right house too. Some flicker. */
export const HOUSE_WINDOWS = [
  { left: 3, top: 48, width: 8, height: 11, glass: '#ffb456', flicker: false },
  { left: 15, top: 52, width: 9, height: 12, glass: '#ffa645', flicker: true },
  { left: 3, top: 93, width: 8, height: 11, glass: '#c87a38', flicker: true },
] as const

function paintStall(grid: PixelGrid): void {
  const d = grid.detail
  // The stall is open at the back, so the street shows through; shelves hang on either side.
  for (const [left, right] of [[68, 82], [118, 131]] as const) {
    for (const shelf of [81, 105]) {
      grid.rect(left, shelf, right, shelf, '#4e3622')
      grid.rect(left, shelf + 1, right, shelf + 1, '#3a2818')
      finely(grid, left, shelf, right, shelf, (_px, py) => (py === shelf * d ? '#6a4a2e' : null))
      grid.line(left + 1, shelf + 2, left + 2, shelf + 4, '#2a1d12')
      grid.line(right - 1, shelf + 2, right - 2, shelf + 4, '#2a1d12')
    }
  }
  // Bottles of every shape: a round flask, a tall one, a squat jar, each with a glint of light and a little label.
  const bottles = [
    [70, 7, '#6a2420', 'tall'],
    [74, 5, '#24452c', 'round'],
    [78, 8, '#263458', 'tall'],
    [120, 6, '#45245a', 'round'],
    [124, 7, '#6a2420', 'tall'],
    [128, 5, '#24452c', 'round'],
  ] as const
  for (const [x, tall, color, shape] of bottles) {
    const top = 80 - tall
    if (shape === 'round') {
      grid.ellipse(x + 1.5, 78, 2, 2.5, (px) => (px < x + 1 ? shade(color, 0.25) : color))
      grid.rect(x + 1, top, x + 1, 76, shade(color, -0.2))
    } else {
      grid.rect(x, top + 2, x + 2, 80, (px) => (px === x ? shade(color, 0.2) : px === x + 2 ? shade(color, -0.2) : color))
      grid.rect(x + 1, top, x + 1, top + 1, shade(color, -0.2))
    }
    finely(grid, x, top - 1, x + 2, 80, (px, py) => {
      if (py === (top - 1) * d && px === x * d + 2) {
        return '#7a5a3a'
      }
      // A glint of light, and a pale label.
      if (px === x * d + 1 && py === (top + 3) * d) {
        return shade(color, 0.6)
      }
      return py >= (top + tall - 3) * d && py < (top + tall - 2) * d && px > x * d && px < (x + 2) * d + 1 ? '#d8c8a0' : null
    })
  }
  // Little boxes and pots on the lower shelves.
  for (const x of [70, 76, 120, 126]) {
    grid.rect(x, 98, x + 4, 104, '#241a12')
    grid.rect(x, 97, x + 4, 97, '#4e3622')
    grid.rect(x + 1, 100, x + 3, 101, '#8a7a5a')
    finely(grid, x, 98, x + 4, 104, (px, py) => (px === x * d || py === 98 * d ? '#3a2a1c' : null))
  }
  // Bundles of herbs hanging from the roof beam to dry.
  for (const [x, length] of [[72, 4], [75, 6], [79, 3], [121, 5], [125, 3]] as const) {
    grid.line(x, 59, x, 59 + length, '#2e4226')
    grid.ellipse(x, 60 + length, 1.4, 1.8, (px) => (px < x ? '#4e7a3a' : '#3e5a30'))
  }

  // Posts with a grain running down them, the little roof, and the striped, scalloped awning with a fringe.
  for (const left of [64, 132]) {
    grid.rect(left, 44, left + 3, 159, '#2b1d12')
    grid.rect(left, 44, left, 159, '#3d2a1a')
    grid.rect(left + 3, 44, left + 3, 159, '#1d130b')
    finely(grid, left, 44, left + 3, 159, (px, py) => (grain(px, Math.floor(py / 5)) < 0.2 ? '#24180f' : null))
  }
  grid.polygon([[57, 46], [100, 34], [143, 46]], (_x, y) => (y % 3 === 0 ? '#2a1d13' : '#1d140d'))
  finely(grid, 57, 34, 143, 46, (px, py) => {
    const cell = grid.pixel(px, py)
    return cell && (px + Math.floor(py / 3) * 5) % 9 === 0 ? '#120c08' : null
  })
  finely(grid, 58, 45, 141, 60, (px, py) => {
    const x = px / d
    const stripe = Math.floor((x - 58) / 6) % 2 === 0
    // A smooth scallop: each stripe's hem is a little curve.
    const phase = ((x - 58) % 6) / 6
    const bottom = (57 + Math.sin(phase * Math.PI) * 2.6) * d
    if (py > bottom) {
      return null
    }
    const color = stripe ? (py < 47 * d ? '#8a3024' : '#6e1f18') : py < 47 * d ? '#3a1410' : '#2a0e0b'
    if (py < 45 * d + 1) {
      return '#140d0a'
    }
    return py > bottom - 1.5 ? shade(color, -0.35) : (px % 6 === 0 && stripe ? shade(color, -0.1) : color)
  })
  // A gold fringe along the scallops.
  finely(grid, 58, 57, 141, 61, (px, py) => {
    const x = px / d
    const bottom = (57 + Math.sin((((x - 58) % 6) / 6) * Math.PI) * 2.6) * d
    return py > bottom && py < bottom + 2 && px % 2 === 0 ? '#c8a040' : null
  })
  grid.rect(126, 58, 126, 66, '#2a1e15')
}

/** Wick: a hooded merchant whose face is only darkness, lit from the right by the stall lantern. */
function paintWick(): PixelGrid {
  const wick = new PixelGrid(MARKET_WIDTH, MARKET_HEIGHT, MARKET_DETAIL)
  const d = MARKET_DETAIL
  const cloak = bands([[0, '#120d09'], [90, '#2c2118'], [109, '#4a3828']], 'x')
  wick.polygon([[71, 153], [72, 138], [76, 126], [86, 118], [114, 118], [124, 126], [128, 138], [129, 153]], cloak)
  // Folds in the cloak falling from the shoulders.
  for (const [x0, x1] of [[86, 84], [114, 116], [93, 91], [107, 109]] as const) {
    wick.line(x0, 127, x1, 153, '#120c08')
  }
  wick.line(100, 134, 100, 153, '#120c08')
  wick.line(115, 127, 117, 153, '#5a4532')
  finely(wick, 71, 118, 129, 153, (px, py) => {
    const cell = wick.pixel(px, py)
    return cell && cell !== '#120c08' && grain(Math.floor(px / 2), py) < 0.06 ? shade(cell, -0.15) : null
  })

  const hood: Point[] = [
    [100, 67], [92, 70], [86, 76], [82, 85], [80, 95], [81, 105], [83, 113], [88, 121],
    [112, 121], [117, 113], [119, 105], [120, 95], [118, 85], [114, 76], [108, 70],
  ]
  wick.polygon(hood, cloak)
  wick.line(97, 70, 89, 84, '#3a2c20')
  wick.line(103, 70, 109, 80, '#1a120c')
  // The lantern catches the right edge of the hood: a bright rim, and a softer band just inside it.
  for (let py = 70 * d; py <= 119 * d; py++) {
    for (let px = 122 * d; px >= 98 * d; px--) {
      if (wick.pixel(px, py)) {
        wick.setPixel(px, py, '#7a5c40')
        wick.setPixel(px - 1, py, '#5a4430')
        if (py % 2) {
          wick.setPixel(px - 2, py, '#4a3828')
        }
        break
      }
    }
  }

  // The cowl round his shoulders, and the clasp at his throat.
  wick.polygon([[82, 118], [100, 129], [118, 118], [120, 126], [100, 138], [80, 126]], (x) => (x < 100 ? '#1a120c' : '#2a1e14'))
  wick.line(82, 119, 100, 129, '#2e2218')
  wick.ellipse(99.5, 130.5, 1.4, 1.4, '#8a7034')
  finely(wick, 98, 129, 101, 132, (px, py) => (px === 99 * d && py === 130 * d ? '#e8c86a' : null))

  // The opening of the hood: a rim of cloth, then darkness where a face should be.
  wick.ellipse(100, 98, 11, 13.5, (x) => (x >= 100 ? '#5a4432' : '#3a2c20'))
  wick.ellipse(100, 98, 9.5, 12, '#040302')

  // A little brass lantern hanging at his belt; his hands are drawn over the scene so they can move.
  wick.line(107, 135, 107, 137, '#3a2a1c')
  wick.rect(105, 138, 109, 143, '#8a7034')
  wick.rect(106, 139, 108, 142, '#ffc56b')
  finely(wick, 105, 137, 109, 143, (px, py) => {
    if (py === 137 * d + 1 && px >= 105 * d + 1 && px <= 109 * d) {
      return '#8a7034'
    }
    return px === 107 * d && py > 139 * d && py < 142 * d ? '#fff1c4' : null
  })
  wick.outline()
  return wick
}

function paintCounter(grid: PixelGrid): void {
  const d = grid.detail
  grid.polygon([[56, 149], [144, 149], [146, 155], [54, 155]], (_x, y) => (y === 149 ? '#8a6340' : '#6b4a2e'))
  finely(grid, 54, 149, 146, 155, (px, py) => {
    const cell = grid.pixel(px, py)
    // The worn top of the counter: grain running along it, and a polished edge at the front.
    if (!cell) {
      return null
    }
    return py === 149 * d ? '#a87a50' : grain(Math.floor(px / 6), py) < 0.2 ? shade(cell, -0.12) : null
  })
  const wood = bands([[155, '#5a3d26'], [163, '#4a3220'], [171, '#3a2617']])
  grid.rect(55, 155, 145, 179, (x, y) => {
    if (y === 163 || y === 171 || x === 75 || x === 125) {
      return '#1d130b'
    }
    return wood(x, y)
  })
  finely(grid, 55, 155, 145, 179, (px, py) => {
    const cell = grid.pixel(px, py)
    if (!cell || cell === '#1d130b') {
      return null
    }
    // Planks with a grain, and iron nails at their ends.
    if ((px === 76 * d + 2 || px === 124 * d - 2) && (py === 158 * d || py === 166 * d || py === 174 * d)) {
      return '#8a8a90'
    }
    return grain(Math.floor(px / 5), py) < 0.18 ? shade(cell, -0.15) : null
  })
}

/** What Wick left on his counter when he went: his last card, pinned down with a tack, and a coin box beside it. */
function paintLeftBehind(grid: PixelGrid): void {
  const d = grid.detail
  // The card, cream with a red tack, written over in tiny neat lines.
  grid.rect(93, 142, 105, 148, '#e8dcc0')
  grid.rect(93, 148, 105, 148, '#b8a888')
  finely(grid, 93, 142, 105, 148, (px, py) => {
    const line = py - 143 * d
    if (line >= 1 && line % 3 === 0 && line < 5 * d && px > 94 * d && px < (line === 3 * d + 3 ? 101 : 104) * d && grain(px, py) > 0.25) {
      return '#4a3a2a'
    }
    return null
  })
  grid.rect(98, 142, 99, 142, '#b03028')
  // The coin box: dark iron-bound wood with a brass slot in its lid.
  grid.rect(112, 143, 121, 148, '#4a3220')
  grid.rect(112, 143, 121, 143, '#6a4a30')
  grid.rect(112, 146, 121, 146, '#2a2a30')
  grid.rect(115, 143, 118, 143, '#c9a24e')
  finely(grid, 115, 143, 118, 143, (px, py) => (py === 143 * d + Math.floor(d / 2) && px > 115 * d && px < 119 * d - 1 ? '#1a120c' : null))
  grid.rect(116, 147, 117, 147, '#8a7034')
}

/** Who stands behind the stall's counter: Wick, nobody (only what he left behind), or a new keeper's figure. */
export type StallKeeper = 'wick' | 'nobody' | PixelGrid

/** Where a new keeper stands behind the counter, in market cells: centred, with the counter hiding them below the chest. */
const KEEPER_SPOT = { left: 68, top: 90 }
/** Story figures are drawn at half the market's scale, so a keeper is doubled to stand as tall as Wick did. */
const KEEPER_SCALE = 2

/** Draws a sprite `scale` times larger, each of its fine pixels becoming a square block. */
function stampScaled(target: PixelGrid, sprite: PixelGrid, left: number, top: number, scale: number): void {
  const d = target.detail
  for (let y = 0; y < sprite.pixelHeight * scale; y++) {
    for (let x = 0; x < sprite.pixelWidth * scale; x++) {
      const color = sprite.pixel(Math.floor(x / scale), Math.floor(y / scale))
      if (color) {
        target.setPixel(left * d + x, top * d + y, color)
      }
    }
  }
}

/** The near side of the street, with whoever keeps the stall, or, once Wick has gone, only what he left behind. */
export function paintNearStreet(phase: DayPhase = 'night', keeper: StallKeeper = 'wick'): PixelGrid {
  const grid = new PixelGrid(MARKET_WIDTH, MARKET_HEIGHT, MARKET_DETAIL)
  const house = paintHouse()
  stamp(grid, house, 0, 0)
  stamp(grid, house, MARKET_WIDTH - house.width, 0, true)

  // A tankard on the tavern's sign, a moon on the other.
  grid.rect(45, 59, 49, 63, '#c9a24e')
  grid.rect(45, 59, 49, 59, '#f4ecdc')
  grid.ellipse(50.5, 61.5, 1.8, 1.8, (x, y) => (Math.hypot(x - 50.5, y - 61.5) > 1 ? '#c9a24e' : null))
  finely(grid, 45, 60, 49, 63, (px) => (px % 3 === 0 ? '#a8823a' : null))
  grid.ellipse(151.5, 61.5, 3.4, 3.4, '#c9a24e')
  grid.ellipse(153.5, 60.5, 2.8, 2.8, '#3b2a1d')

  // The string the lanterns hang from, sagging across the street.
  for (let step = 0; step <= 600; step++) {
    const t = step / 600
    grid.setPixel(Math.round((37 + 125 * t) * MARKET_DETAIL), Math.round((15 + 45 * t * (1 - t)) * MARKET_DETAIL), '#120c0a')
  }

  paintStall(grid)
  if (keeper === 'wick') {
    stamp(grid, paintWick(), 0, 0)
  } else if (keeper !== 'nobody') {
    stampScaled(grid, keeper, KEEPER_SPOT.left, KEEPER_SPOT.top, KEEPER_SCALE)
  }
  paintCounter(grid)
  if (keeper === 'nobody') {
    paintLeftBehind(grid)
  }
  relightGrid(grid, phase)
  return grid
}

// ── Small animated pieces, laid over the street ─────────────────────────────

/** A house window: lamplit glass in the dark hours, glass reflecting the sky by day. */
export function paintHouseWindow(width: number, height: number, glass: string, phase: DayPhase = 'night'): PixelGrid {
  if (!isLamplit(phase)) {
    const pane = paintHouseWindow(width, height, '#4a5a6a')
    relightGrid(pane, phase)
    return pane
  }
  const d = MARKET_DETAIL
  const pane = new PixelGrid(width, height, d)
  pane.rect(0, 0, width - 1, height - 1, '#140d0a')
  // Small panes of glass in a lattice: warm light, a little dimmer toward the bottom, each pane with a bright corner.
  finely(pane, 0, 0, width - 1, height - 1, (px, py) => {
    if (px < 2 || py < 2 || px >= width * d - 2 || py >= height * d - 2) {
      return null
    }
    const [mx, my] = [Math.floor(width * d / 2), Math.floor(height * d / 2)]
    if (Math.abs(px - mx) < 1 || Math.abs(py - my) < 1) {
      return '#3a2414'
    }
    if ((px - 2) % 4 === 0 && (py - 2) % 5 === 0) {
      return shade(glass, 0.4)
    }
    return py > my ? shade(glass, -0.15) : glass
  })
  return pane
}

const LANTERN_COLORS = { frame: '#8a7034', dark: '#2a1f14', glow: '#ffc56b', core: '#fff1c4', cap: '#5a4520' }
/** By day the lanterns are out: dull glass in the same frames. */
const UNLIT_LANTERN_COLORS = { ...LANTERN_COLORS, glow: '#8a7a5a', core: '#a8987a' }

const lanternColors = (phase: DayPhase) => (isLamplit(phase) ? LANTERN_COLORS : UNLIT_LANTERN_COLORS)

/** A paper lantern on the string: a round glowing body, ribbed, with a cap and a tassel. */
export function paintStringLantern(phase: DayPhase = 'night'): PixelGrid {
  const colors = lanternColors(phase)
  const lantern = new PixelGrid(4, 6, MARKET_DETAIL)
  lantern.ellipse(2, 3, 2, 2.4, (x) => (x < 2 ? colors.core : colors.glow))
  finely(lantern, 0, 0, 3, 5, (px, py) => {
    const cell = lantern.pixel(px, py)
    if (py < 2) {
      return px >= 2 && px <= 5 ? colors.cap : null
    }
    if (py >= 10) {
      return px >= 3 && px <= 4 ? colors.cap : null
    }
    return cell && py % 3 === 0 ? colors.glow : null
  })
  return lantern
}

/** The lantern hanging in Wick's stall; it hangs from the hook at (126, 66). */
export const STALL_LANTERN_SPOT: Point = [123, 66]

/** The stall's brass lantern: a domed cap, glass panes round a bright flame, a ring at the bottom. */
/** The stall's lantern, lit after dark unless `lit` says it has been blown out. */
export function paintStallLantern(phase: DayPhase = 'night', lit = isLamplit(phase)): PixelGrid {
  const colors = lit ? LANTERN_COLORS : UNLIT_LANTERN_COLORS
  const lantern = new PixelGrid(7, 10, MARKET_DETAIL)
  lantern.ellipse(3.5, 1.5, 2.2, 1.5, colors.frame)
  lantern.rect(1, 2, 5, 2, colors.frame)
  lantern.rect(0, 3, 6, 8, colors.glow)
  lantern.rect(1, 9, 5, 9, colors.frame)
  finely(lantern, 0, 2, 6, 9, (px, py) => {
    if (px === 0 || px === 13 || px === 7 || py === 6 || py === 17) {
      return colors.dark
    }
    // The flame in the middle: a pale core inside the glow.
    const [dx, dy] = [px - 6.5, py - 11]
    return Math.abs(dx) < 2 && dy > -4 && dy < 3 ? colors.core : null
  })
  lantern.setPixel(7, 19, colors.frame)
  // Blown out after dark, it sits in the same dusk or moonlight as the rest of the street.
  if (!lit && isLamplit(phase)) {
    relightGrid(lantern, phase)
  }
  return lantern
}

/** Where Wick's gloved hands rest on the counter, at their middle. */
export const WICK_HANDS: Point[] = [[88, 149], [112, 149]]

/** One of Wick's gloves: dark leather, fingers curled over the counter's edge, knuckles catching the light. */
export function paintWickGlove(): PixelGrid {
  const glove = new PixelGrid(12, 8, MARKET_DETAIL)
  glove.ellipse(6, 4.5, 5, 3.5, '#1d150f')
  finely(glove, 1, 1, 11, 8, (px, py) => {
    const cell = glove.pixel(px, py)
    if (!cell) {
      return null
    }
    if (py >= 11 && (px - 3) % 4 === 0) {
      return '#0e0a07'
    }
    return py <= 4 && px > 5 && px < 18 ? (px % 4 === 1 ? '#4a3828' : '#2e2218') : null
  })
  glove.outline()
  return glove
}

/** Wick's eyes, the only part of his face anyone has seen, at their left pixel. */
export const WICK_EYES: Point[] = [[95, 96], [102, 96]]

export type TownspersonExtra = 'basket' | 'staff' | 'none'

/** A townsperson's look: what they carry and the colour of their cloak (in night colours, lit like everything else). */
export interface Townsperson {
  extra: TownspersonExtra
  cloak: string
}

/** A cloaked townsperson crossing the street, 18 units wide and 20 tall, standing at the bottom centre. */
export function paintTownsperson({ extra, cloak }: Townsperson, phase: DayPhase = 'night'): PixelGrid {
  const person = new PixelGrid(18, 20, MARKET_DETAIL)
  const cloakShade = (x: number) => (x >= 10 ? shade(cloak, 0.18) : cloak)
  if (extra === 'staff') {
    person.line(3, 19, 2, 0, '#4a3420')
  }
  person.polygon([[6, 7], [12, 7], [14, 13], [15, 19], [3, 19], [4, 13]], cloakShade)
  person.line(9, 9, 9, 18, shade(cloak, -0.3))
  person.line(7, 10, 6, 18, shade(cloak, -0.2))
  person.ellipse(9, 4, 3.5, 4, cloakShade)
  // The face in the shadow of the hood: a pale oval, two dark eyes.
  person.ellipse(9.5, 4.8, 1.6, 1.8, '#7a5a48')
  finely(person, 8, 3, 11, 6, (px, py) => (py === 9 && (px === 18 || px === 20) ? '#2a1a14' : null))
  person.rect(6, 19, 7, 19, '#1a1210')
  person.rect(11, 19, 12, 19, '#1a1210')
  if (extra === 'basket') {
    person.rect(13, 11, 16, 14, '#6a4a28')
    finely(person, 13, 11, 16, 14, (px, py) => ((px + py) % 3 === 0 ? '#4a3018' : py === 22 ? '#8a6a3a' : null))
    person.ellipse(14.5, 10.5, 1.2, 1, '#a8302a')
    person.set(15, 10, '#4a6a2a')
  }
  person.outline()
  relightGrid(person, phase)
  return person
}

/** Wick from the chest up, for the Chronicle: the same hooded figure as at his stall, eyes lit. */
export function paintWickPortrait(): PixelGrid {
  const wick = paintWick()
  const d = MARKET_DETAIL
  const [left, top, size] = [70, 64, 60]
  const portrait = new PixelGrid(size, size, d)
  for (let y = 0; y < size * d; y++) {
    for (let x = 0; x < size * d; x++) {
      const color = wick.pixel(left * d + x, top * d + y)
      if (color) {
        portrait.setPixel(x, y, color)
      }
    }
  }
  for (const [eyeX, eyeY] of WICK_EYES) {
    portrait.rect(eyeX - left, eyeY - top, eyeX - left + 2, eyeY - top + 1, '#ffd98a')
    portrait.setPixel((eyeX - left + 1) * d, (eyeY - top) * d, '#fff1c4')
  }
  return portrait
}
