import { bands, speckle } from './marketPixels'
import { PixelGrid, shade } from './pixel'

/** Story scenes are painted 200×150 and stretched across the reader's stage. */
export const SCENE_WIDTH = 200
export const SCENE_HEIGHT = 150

export type Point = readonly [number, number]

// ── The Old Watch Fort, burned and taken, at dusk ───────────────────────────

/**
 * Stone blocks at double detail: each block lit along its top and left, shadowed along its bottom, with mortar between
 * and the odd crack, in a few tones so no two neighbours match.
 */
function fineMasonry(grid: PixelGrid, x0: number, y0: number, x1: number, y1: number, base: string, blockWidth = 16, blockHeight = 10): void {
  grid.rect(x0, y0, x1, y1, (x, y) => {
    const row = Math.floor((y - y0) / blockHeight)
    const offset = row % 2 ? blockWidth / 2 : 0
    const inRow = (y - y0) % blockHeight
    const across = Math.floor(x - x0 + offset) % blockWidth
    if (inRow === blockHeight - 1 || across === 0) {
      return shade(base, -0.45)
    }
    const block = Math.floor((x - x0 + offset) / blockWidth) * 3 + row * 5
    const tone = [0, -0.07, 0.05, -0.12, 0.02][block % 5]
    if (inRow === 0 || across === 1) {
      return shade(base, tone + 0.12)
    }
    if (inRow === blockHeight - 2) {
      return shade(base, tone - 0.14)
    }
    // A hairline crack across one block in seven.
    if (block % 7 === 3 && Math.abs(across - inRow * 1.4 - 3) < 0.6) {
      return shade(base, -0.4)
    }
    return shade(base, hash(x, y) < 0.1 ? tone + 0.06 : hash(y, x) < 0.06 ? tone - 0.08 : tone)
  })
}

export function paintFortYard(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  // ── A sunset after the battle: a glowing sky, a sun sinking behind the hills, clouds lit from underneath ──
  grid.rect(0, 0, width - 1, 152, bands([[0, '#2a1e3a'], [36, '#4a2a44'], [68, '#7a3a42'], [96, '#b05a3a'], [120, '#d8823a'], [140, '#e8a04a']]))
  grid.ellipse(300, 132, 16, 16, (x, y) => (y > 140 ? null : Math.hypot(x - 300, y - 132) > 13 ? '#f0b85a' : '#fff0c0'))
  for (const [x, y, length] of [[20, 70, 90], [150, 90, 110], [280, 60, 100], [330, 104, 70]] as const) {
    grid.rect(x, y, x + length, y + 3, (px, py) => ((px * 3 + py) % 5 === 0 ? null : py === y + 3 ? '#e8905a' : py === y + 2 ? '#c86a4a' : '#8a4a4a'))
  }
  grid.polygon([[0, 140], [60, 116], [140, 128], [220, 108], [300, 124], [400, 112], [400, 152], [0, 152]], (x, y) => ((x + y) % 6 === 0 ? '#3a2a3a' : '#2e2232'))
  grid.polygon([[0, 152], [80, 138], [180, 148], [260, 136], [340, 146], [400, 140], [400, 160], [0, 160]], '#221a28')

  // ── The fort: a broken tower on the left, the long wall with its battlements, breaches, and the burned gate ──
  fineMasonry(grid, 0, 60, 92, 224, '#5e5660', 16, 10)
  for (const [x, rise] of [[0, 8], [14, 2], [28, 10], [42, 0], [56, 6], [70, 4], [84, 8]] as const) {
    fineMasonry(grid, x, 60 - rise, x + 7, 59, '#5e5660', 8, 5)
  }
  grid.polygon([[36, 88], [60, 80], [68, 124], [32, 132]], (x, y) => ((x + y) % 5 === 0 ? '#1e141a' : '#120c10'))
  for (const [x, y] of [[34, 90], [58, 82], [66, 120], [35, 128], [48, 84]] as const) {
    grid.rect(x - 3, y - 2, x + 3, y + 2, (px, py) => (py === y - 2 ? '#7a7078' : px > x + 1 ? '#3a3238' : '#5a5258'))
  }
  fineMasonry(grid, 92, 104, width - 1, 224, '#524a52', 20, 12)
  for (let x = 92; x < width; x += 24) {
    fineMasonry(grid, x, 92, x + 12, 103, '#524a52', 12, 6)
  }
  grid.polygon([[192, 104], [208, 120], [224, 104]], (x, y) => grid.get(x, y - 30) ?? '#7a3a42')
  grid.polygon([[300, 92], [312, 116], [332, 108], [344, 92]], '#d8823a')
  for (const [x, y] of [[198, 108], [218, 108], [306, 106], [328, 104]] as const) {
    grid.rect(x - 2, y - 2, x + 2, y + 1, '#3a3238')
  }
  // Soot streaked up the wall from the fires.
  for (const [cx, cy, rx, ry] of [[60, 160, 20, 28], [220, 140, 24, 16], [340, 180, 28, 20], [266, 132, 34, 22]] as const) {
    grid.ellipse(cx, cy, rx, ry, (x, y) => {
      const cell = grid.get(x, y)
      const strength = 1 - Math.hypot((x - cx) / rx, (y - cy) / ry)
      return cell && hash(x, y) < strength * 0.9 ? mix(cell, '#1a1418', 0.45) : null
    })
  }
  // The burned gate: a dark arch, a charred portcullis, timbers fallen across it.
  grid.rect(240, 152, 292, 224, '#0e0a0c')
  grid.ellipse(266, 152, 26, 16, (_x, y) => (y <= 152 ? '#0e0a0c' : null))
  for (let index = 0; index < 13; index++) {
    const angle = Math.PI + (index / 12) * Math.PI
    const [x, y] = [266 + Math.cos(angle) * 30, 152 + Math.sin(angle) * 19]
    grid.rect(Math.round(x) - 3, Math.round(y) - 2, Math.round(x) + 3, Math.round(y) + 2, (px, py) => (py === Math.round(y) - 2 ? '#7a727a' : px === Math.round(x) + 3 ? '#3a343a' : '#605860'))
  }
  for (const x of [248, 260, 272, 284]) {
    grid.rect(x, 162, x + 2, 224, (px, py) => (py > 196 ? (px === x ? '#4a2a18' : '#2a1a12') : px === x ? '#2e2018' : '#1a120e'))
  }
  for (const y of [176, 196]) {
    grid.rect(244, y, 288, y + 1, '#2a1a12')
  }
  for (const [x0, y0, x1, y1] of [[242, 222, 290, 206], [250, 224, 284, 214]] as const) {
    grid.line(x0, y0, x1, y1, '#3a2214')
    grid.line(x0, y0 + 1, x1, y1 + 1, '#1a0e08')
    grid.set(x1, y1, '#ff7a2a')
  }
  // A painted shield nailed over the gate.
  grid.rect(258, 128, 274, 142, (x, y) => (x === 258 || x === 274 || y === 128 ? '#e8b33a' : x < 266 ? (y < 135 ? '#2a4a8a' : '#a8302a') : y < 135 ? '#a8302a' : '#2a4a8a'))
  grid.polygon([[258, 142], [266, 151], [274, 142]], (x) => (x < 266 ? '#a8302a' : '#2a4a8a'))
  grid.line(258, 142, 266, 151, '#e8b33a')
  grid.line(274, 142, 266, 151, '#e8b33a')

  // ── Torches in iron brackets along the wall ──
  for (const x of [120, 220, 300]) {
    grid.rect(x, 110, x + 2, 124, (px) => (px === x ? '#4a3220' : '#2a1a10'))
    grid.rect(x - 2, 124, x + 4, 125, '#3a3a40')
    grid.rect(x - 2, 108, x + 4, 109, '#5a4a3a')
    grid.rect(x, 104, x + 2, 107, '#ffb456')
    grid.set(x + 1, 103, '#fff0b0')
  }
  // ── Ivy climbing the stone, a leaf at every turn ──
  for (const [x, y, length] of [[96, 116, 50], [200, 124, 34], [328, 112, 52], [112, 160, 30], [8, 140, 44]] as const) {
    for (let step = 0; step < length; step++) {
      const vx = x + Math.round(Math.sin(step / 4) * 3)
      grid.set(vx, y + step, '#2e4a24')
      if (step % 3 === 0) {
        const side = step % 6 === 0 ? -1 : 1
        grid.rect(vx + side, y + step - 1, vx + side * 2, y + step, step % 2 ? '#4e7a38' : '#6a9a44')
      }
    }
  }
  // ── Your crimson banner raised over the taken wall ──
  grid.rect(156, 52, 157, 104, (x) => (x === 156 ? '#4a3420' : '#2a1e14'))
  grid.set(156, 51, '#e8b33a')
  grid.polygon([[158, 52], [184, 54], [178, 62], [184, 70], [158, 68]], (x) => ((x - 158) % 6 === 5 ? '#7a1e18' : (x - 158) % 6 < 2 ? '#c8483a' : '#a8302a'))
  for (const [x, y] of [[167, 59], [168, 58], [169, 59], [168, 60], [168, 61]] as const) {
    grid.set(x, y, '#e8b33a')
  }

  // ── The courtyard: trampled earth, ruts, puddles holding the sunset, straw, rubble ──
  grid.rect(0, 224, width - 1, height - 1, bands([[224, '#3e3226'], [252, '#372c21'], [276, '#30261c']]))
  grid.rect(0, 224, width - 1, height - 1, (x, y) => (hash(x, y) < 0.09 ? '#4e4032' : hash(y, x) < 0.05 ? '#251c14' : null))
  for (const offset of [-30, 30]) {
    grid.line(266 + offset * 0.4, 226, 230 + offset * 2.2, 299, '#2a2018')
    grid.line(267 + offset * 0.4, 226, 231 + offset * 2.2, 299, '#463a2c')
  }
  for (const [x, y, rx] of [[120, 262, 14], [300, 286, 18], [180, 292, 10]] as const) {
    grid.ellipse(x, y, rx, rx * 0.25, (px, py) => (py < y ? '#d8823a' : (px + py) % 3 === 0 ? '#e8a04a' : '#b05a3a'))
  }
  for (let index = 0; index < 60; index++) {
    const x = (index * 67 + 13) % width
    const y = 230 + ((index * 31) % 68)
    grid.line(x, y, x + 3 + (index % 3), y - 1 + (index % 2), index % 2 ? '#c8a84a' : '#a88a3a')
  }
  for (const [x, y, size] of [[120, 236, 8], [132, 240, 6], [176, 232, 10], [352, 244, 8], [20, 256, 10], [372, 272, 12], [364, 284, 6]] as const) {
    grid.ellipse(x, y, size, size * 0.6, (px, py) => (py < y - size * 0.2 ? '#7a727a' : px < x ? '#5a5258' : '#45404a'))
    grid.line(x - size * 0.5, y - 1, x + size * 0.3, y + 1, '#3a343a')
  }
  // A broken cart, a fallen banner, and a crate of salvage.
  shadowUnder(grid, 334, 268, 36, 6)
  prop(grid, (layer) => {
    // Its bed tipped on one side, planks split, one wheel off and lying flat.
    layer.polygon([[300, 256], [360, 244], [364, 260], [304, 272]], (x, y) => ((x - 300) % 9 === 0 ? '#3a2412' : (y + x * 0.2) % 5 < 1 ? '#6a4626' : '#5a3a1e'))
    layer.polygon([[300, 252], [358, 240], [360, 245], [302, 257]], '#7a5232')
    for (const x of [318, 334, 348]) {
      layer.line(x, 250 - (x - 300) * 0.2, x + 3, 266 - (x - 300) * 0.2, '#2e1c0e')
    }
    layer.line(340, 248, 352, 262, '#2e1c0e')
    wheel(layer, 312, 272, 10)
  })
  prop(grid, (layer) => {
    // The fallen banner: crumpled cloth in folds, its gold fringe in the mud.
    layer.polygon([[40, 276], [112, 264], [116, 280], [44, 292]], (x, y) => {
      const fold = Math.sin((x - 40) / 6 + y / 20)
      return fold > 0.55 ? '#8a2a20' : fold < -0.5 ? '#4e140e' : '#6e1f18'
    })
    layer.line(44, 280, 112, 268, '#a8402e')
    for (let x = 44; x <= 116; x += 2) {
      layer.set(x, Math.round(291 - ((x - 44) * 12) / 72), '#e8b33a')
      layer.set(x + 1, Math.round(292 - ((x - 44) * 12) / 72), '#a8822a')
    }
    // The crest, a gold tower, half folded under.
    layer.rect(72, 274, 78, 282, (x, y) => (y === 274 && x % 2 ? null : x === 78 ? '#a8822a' : '#e8b33a'))
    layer.line(30, 286, 46, 280, '#5a4030')
  })
  shadowUnder(grid, 164, 270, 14, 3)
  prop(grid, (layer) => {
    // A crate of salvage: slatted planks with nails at the corners, a broken sword poking out.
    layer.rect(152, 248, 176, 268, (x, y) => ((y - 248) % 7 === 6 ? '#3a2412' : x < 158 ? '#8a6038' : x > 170 ? '#5e3e20' : '#74502c'))
    layer.line(153, 266, 175, 250, '#5a3a1e')
    layer.line(153, 265, 175, 249, '#8a6038')
    for (const [x, y] of [[154, 250], [174, 250], [154, 266], [174, 266]] as const) {
      layer.set(x, y, '#c4ccd8')
    }
    layer.line(166, 247, 170, 238, '#b4c0cf')
    layer.rect(164, 246, 168, 247, '#d8a23a')
  })

  // ── A supply cart under a blue tarp, hay bales bound with twine, a horse tethered at a post ──
  shadowUnder(grid, 214, 236, 30, 5)
  prop(grid, (layer) => {
    // The cart bed: planks with a darker seam between each, an iron-shod rim along the top.
    layer.rect(190, 208, 238, 228, (x, y) => ((x - 190) % 8 === 0 ? '#3a2412' : y === 208 ? '#8a6038' : y > 224 ? '#4e321a' : (x * 7 + y) % 13 === 0 ? '#6a4626' : '#5a3a1e'))
    layer.rect(190, 228, 238, 229, '#3a3a40')
    // The tarp, roped down, sagging in folds between the ropes.
    layer.polygon([[186, 209], [212, 188], [216, 188], [242, 209]], (x, y) => {
      const fold = (x - 186) % 12
      return fold < 2 ? '#24486e' : y < 196 ? '#4a7aaa' : x < 214 ? '#3a6a9a' : '#2e5884'
    })
    layer.line(186, 209, 242, 209, '#1e3a58')
    for (const x of [196, 214, 232]) {
      layer.line(x, 194 + Math.abs(x - 214) * 0.6, x, 212, '#c8b890')
    }
    // A sack poking out of the tarp's open end.
    layer.ellipse(236, 204, 5, 4, (x) => (x < 236 ? '#c8b08a' : '#a8906a'))
    wheel(layer, 200, 232, 7)
    wheel(layer, 228, 232, 7)
  })
  shadowUnder(grid, 282, 230, 18, 3)
  for (const [x, y] of [[268, 216], [284, 220], [276, 206]] as const) {
    prop(grid, (layer) => {
      // A hay bale: straw in short strokes, rounded at the corners, bound twice with twine.
      layer.rect(x, y, x + 14, y + 10, (px, py) => {
        if ((px === x || px === x + 14) && (py === y || py === y + 10)) {
          return null
        }
        if (px === x + 4 || px === x + 10) {
          return '#7a5a2a'
        }
        const stroke = (px * 3 + py * 5) % 7
        return py === y ? '#f0d878' : stroke === 0 ? '#a88a3a' : stroke === 3 ? '#e8cc6a' : '#c8a84a'
      })
      layer.set(x + 2, y - 1, '#e8cc6a')
      layer.set(x + 12, y - 1, '#c8a84a')
    })
  }
  // The hitching post, and the horse tethered to it, cropping at nothing.
  prop(grid, (layer) => layer.rect(83, 196, 87, 234, (x) => (x === 83 ? '#6a4c36' : x === 87 ? '#2a1c12' : '#4a3424')))
  shadowUnder(grid, 112, 238, 26, 4)
  prop(grid, (layer) => paintHorse(layer, 112, 206))
  grid.line(86, 206, 146, 188, '#8a7a5a')
  return grid
}

/** A soft dark oval on the ground, for something standing on it. */
function shadowUnder(grid: PixelGrid, cx: number, cy: number, rx: number, ry: number): void {
  grid.ellipse(cx, cy, rx, ry, (x, y) => {
    const cell = grid.get(x, y)
    return cell ? mix(cell, '#140e10', 0.4) : null
  })
}

/** The dark edge round every object in a scene, tinted toward what it edges, the same as round the characters. */
const OUTLINE = '#1a1214'

/** The box a set of pixels fills: its left, top, right, and bottom, or null when there are none. */
type Bounds = readonly [number, number, number, number] | null

/** The smallest box round every painted cell of a grid, found in one pass over its cells. */
function boundsOf(width: number, cells: readonly unknown[], isPainted: (index: number) => boolean): Bounds {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]
  for (let index = 0; index < cells.length; index++) {
    if (isPainted(index)) {
      const [x, y] = [index % width, Math.floor(index / width)]
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  return left === Infinity ? null : [left, top, right, bottom]
}

/**
 * Draws a dark outline round a set of painted pixels, on the empty side of each edge. Only the box round them (and a
 * pixel beyond it) is searched, so outlining a small prop in a big scene stays quick.
 */
function outlineMask(grid: PixelGrid, inside: (x: number, y: number) => boolean, bounds: Bounds): void {
  if (!bounds) {
    return
  }
  const [left, top, right, bottom] = bounds
  const edges: [number, number, string][] = []
  for (let y = Math.max(0, top - 1); y <= Math.min(grid.height - 1, bottom + 1); y++) {
    for (let x = Math.max(0, left - 1); x <= Math.min(grid.width - 1, right + 1); x++) {
      if (inside(x, y)) {
        continue
      }
      const neighbour = ([[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const).find(([nx, ny]) => inside(nx, ny))
      if (neighbour) {
        edges.push([x, y, mix(grid.get(...neighbour) ?? OUTLINE, OUTLINE, 0.8)])
      }
    }
  }
  for (const [x, y, color] of edges) {
    grid.set(x, y, color)
  }
}

/**
 * Runs some painting straight onto the scene, then outlines whatever it changed, so objects painted among the scenery
 * get the same dark edge as the props and the characters.
 */
function outlined(grid: PixelGrid, paint: () => void): void {
  const before = [...grid.cells]
  paint()
  const changed = (x: number, y: number) => x >= 0 && y >= 0 && x < grid.width && y < grid.height && grid.cells[y * grid.width + x] !== before[y * grid.width + x]
  const mask = new Set<number>()
  grid.cells.forEach((_cell, index) => {
    if (changed(index % grid.width, Math.floor(index / grid.width))) {
      mask.add(index)
    }
  })
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < grid.width && y < grid.height && mask.has(y * grid.width + x)
  outlineMask(grid, inside, boundsOf(grid.width, grid.cells, (index) => mask.has(index)))
}

/**
 * Paints a prop on its own layer, then lays it over the scene lit like the figures: a bright top edge, light on the
 * side facing the sunset, shadow on the other, and a dark outline.
 */
/** The light a scene's props catch: warm sunset light by default, cold snowlight in the Grey Keep. */
interface PropLight {
  /** On each top edge. */
  top: string
  /** On the side facing the light. */
  side: string
}

const SUNSET: PropLight = { top: '#ffd8a0', side: '#ffb070' }
const SNOWLIGHT: PropLight = { top: '#dfe6f4', side: '#c8d0e8' }

function prop(grid: PixelGrid, paint: (layer: PixelGrid) => void, light: PropLight = SUNSET): void {
  const layer = new PixelGrid(grid.width, grid.height)
  paint(layer)
  const bounds = boundsOf(layer.width, layer.cells, (index) => layer.cells[index] !== null)
  if (!bounds) {
    return
  }
  const [left, top, right, bottom] = bounds
  const lit: [number, number, string][] = []
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const cell = layer.get(x, y)
      if (!cell) {
        continue
      }
      lit.push([x, y, !layer.get(x, y - 1) ? mix(cell, light.top, 0.3) : !layer.get(x + 1, y) ? mix(cell, light.side, 0.18) : !layer.get(x - 1, y) || !layer.get(x, y + 1) ? mix(cell, '#140e10', 0.3) : cell])
    }
  }
  for (const [x, y, color] of lit) {
    grid.set(x, y, color)
  }
  outlineMask(grid, (x, y) => layer.get(x, y) !== null, bounds)
}

/** A cart wheel: an iron rim, a wooden felloe, six spokes, and a hub. */
function wheel(layer: PixelGrid, cx: number, cy: number, radius: number): void {
  layer.ellipse(cx, cy, radius, radius, (x, y) => {
    const r = Math.hypot(x - cx, y - cy)
    if (r > radius - 1) {
      return '#3a3a40'
    }
    if (r > radius - 2.5) {
      return '#5a3a1e'
    }
    if (r < 2) {
      return r < 1 ? '#8a8a90' : '#4a2e16'
    }
    const angle = Math.atan2(y - cy, x - cx)
    return Math.abs(Math.sin(angle * 3)) < 0.22 ? '#6a4626' : null
  })
}

/** A bay horse standing side-on, facing right: shaded barrel, arched neck, mane and tail, a red saddle cloth. */
function paintHorse(layer: PixelGrid, cx: number, cy: number): void {
  const coat = (x: number, y: number) => (y < cy - 6 ? '#946038' : y > cy + 6 ? '#5e381e' : x > cx + 10 ? '#86542e' : '#7a4a2a')
  // Tail, behind everything: a dark sweep with lighter strands.
  layer.polygon([[cx - 16, cy - 6], [cx - 20, cy - 2], [cx - 24, cy + 12], [cx - 22, cy + 18], [cx - 18, cy + 8], [cx - 14, cy - 2]], (x, y) => ((x + y) % 4 === 0 ? '#3a2418' : '#241610'))
  // The far legs, a shade darker.
  for (const x of [cx - 10, cx + 12]) {
    leg(layer, x, cy + 6, '#5a3620')
  }
  // The barrel of the body, the haunch and the shoulder.
  layer.ellipse(cx, cy, 17, 9, coat)
  layer.ellipse(cx - 11, cy - 1, 7, 8, coat)
  layer.ellipse(cx + 11, cy, 6, 8, coat)
  // The neck, arched up to the head.
  layer.polygon([[cx + 10, cy - 6], [cx + 22, cy - 24], [cx + 30, cy - 24], [cx + 24, cy - 10], [cx + 16, cy + 4]], coat)
  // The head: a long face tapering to a darker muzzle, an ear, an eye, a nostril.
  layer.polygon([[cx + 22, cy - 26], [cx + 32, cy - 28], [cx + 42, cy - 18], [cx + 42, cy - 14], [cx + 36, cy - 13], [cx + 26, cy - 18]], (x) => (x > cx + 37 ? '#4a2a18' : '#86542e'))
  layer.polygon([[cx + 25, cy - 26], [cx + 27, cy - 32], [cx + 29, cy - 26]], '#6a3e22')
  layer.set(cx + 32, cy - 23, '#140a08')
  layer.set(cx + 33, cy - 24, '#e8d8c0')
  layer.set(cx + 40, cy - 15, '#140a08')
  // A white blaze down the face.
  layer.line(cx + 31, cy - 26, cx + 39, cy - 17, '#e8dcc8')
  // The mane, falling along the top of the neck.
  for (let step = 0; step <= 14; step++) {
    const x = cx + 10 + step * 0.9
    const y = cy - 6 - step * 1.3
    layer.line(x, y - 1, x - 2, y + 2 + (step % 3), step % 2 ? '#2a1a10' : '#3a2418')
  }
  // The near legs.
  for (const x of [cx - 6, cx + 8]) {
    leg(layer, x, cy + 6, '#7a4a2a')
  }
  // A red saddle cloth with a gold edge, and the saddle on it.
  layer.polygon([[cx - 8, cy - 9], [cx + 8, cy - 9], [cx + 9, cy + 2], [cx - 9, cy + 2]], (x, y) => (y === cy + 2 || x === cx - 9 || x === cx + 9 ? '#e8b33a' : (x + y) % 5 === 0 ? '#8a2420' : '#a8302a'))
  layer.polygon([[cx - 5, cy - 12], [cx + 6, cy - 12], [cx + 5, cy - 7], [cx - 4, cy - 7]], '#4a2e16')
  layer.rect(cx - 5, cy - 13, cx - 3, cy - 12, '#5a3a1e')
  layer.line(cx, cy - 7, cx, cy + 6, '#3a2418')
  layer.rect(cx - 1, cy + 6, cx + 1, cy + 8, '#8a8a90')
}

/** A horse's leg: a thick forearm tapering to the knee, a slim cannon bone, a pale fetlock, and a dark hoof. */
function leg(layer: PixelGrid, x: number, top: number, color: string): void {
  layer.polygon([[x - 2, top], [x + 3, top], [x + 2, top + 12], [x - 1, top + 12]], color)
  layer.rect(x - 1, top + 12, x + 1, top + 24, color)
  layer.rect(x - 1, top + 25, x + 2, top + 27, '#c8b89a')
  layer.rect(x - 1, top + 28, x + 2, top + 30, '#1a1210')
}

/** Where smoke rises from the fort, for the drifting smoke drawn over the scene. */
export const FORT_SMOKE: readonly Point[] = [[34, 40], [104, 52], [160, 48]]

// ── The cellar beneath the fort, by torchlight ──────────────────────────────

export function paintFortCellar(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  const FLOOR = 224
  const VOID = '#0c080a'
  // ── The back wall: old stone blocks, damp and stained ──
  fineMasonry(grid, 0, 0, width - 1, FLOOR, '#3e3438', 18, 11)
  for (const [x, length] of [[48, 60], [176, 44], [232, 70], [352, 52]] as const) {
    // Damp streaks running down from the vault, and green moss where they pool.
    grid.rect(x - 2, 30, x + 3, 30 + length, (px, py) => (hash(px, py) < 0.55 ? mix(grid.get(px, py) ?? '#3e3438', '#1a2420', 0.35) : null))
    grid.rect(x - 4, 28 + length, x + 5, 32 + length, (px, py) => (hash(px, py) < 0.5 ? (hash(py, px) < 0.5 ? '#3a5a32' : '#2a4428') : null))
  }

  // ── Three vaulted arches, deep and dark, each ringed with wedge-shaped stones ──
  for (const cx of [80, 200, 320]) {
    const [top, rx, ry] = [120, 52, 68]
    grid.ellipse(cx, top, rx, ry, (_x, y) => (y > top ? null : VOID))
    grid.rect(cx - rx, top, cx + rx, FLOOR, VOID)
    // The far wall of the vault, dim stone that fades into darkness toward the top, with a barred alcove in the middle.
    const back = new PixelGrid(width, height)
    fineMasonry(back, cx - rx, top - ry, cx + rx, FLOOR - 1, '#2e2629', 14, 9)
    grid.ellipse(cx, top, rx, ry, (_x, y) => (y > top ? null : VOID))
    for (let y = top - ry; y < FLOOR; y++) {
      for (let x = cx - rx; x <= cx + rx; x++) {
        if (grid.get(x, y) !== VOID) {
          continue
        }
        const dark = 0.25 + 0.65 * Math.min(1, Math.max(0, (FLOOR - 20 - y) / (FLOOR - 20 - (top - ry))))
        const edge = Math.min(1, Math.abs(x - cx) / rx)
        grid.set(x, y, mix(back.get(x, y) ?? VOID, VOID, Math.min(0.95, dark + edge * edge * 0.3)))
      }
    }
    grid.rect(cx - 10, 150, cx + 10, 176, (x, y) => (y === 150 || x === cx - 10 || x === cx + 10 ? '#2a2226' : (x - cx) % 5 === 0 ? '#3a3236' : '#120c0e'))
    // The voussoirs: wedge stones round the arch, lit on the top and dark below.
    for (let index = 0; index <= 14; index++) {
      const angle = Math.PI + (index / 14) * Math.PI
      const [x, y] = [cx + Math.cos(angle) * (rx + 4), top + Math.sin(angle) * (ry + 4)]
      grid.ellipse(Math.round(x), Math.round(y), 5, 4, (px, py) => (py < y - 2 ? '#6a6064' : px > x + 2 ? '#3a3236' : index % 2 ? '#544a4e' : '#5c5256'))
    }
    // A keystone at the crown.
    grid.rect(cx - 5, top - ry - 10, cx + 5, top - ry + 2, (x, y) => (y === top - ry - 10 ? '#7a7074' : x > cx + 3 ? '#3e3438' : '#62585c'))
  }
  // ── Pillars between the arches: a square base, a shaft, and a carved capital ──
  for (const x of [20, 140, 260, 380]) {
    grid.rect(x - 7, 40, x + 7, FLOOR, (px, py) => {
      const course = (py - 40) % 14
      if (course === 13) {
        return '#221c1e'
      }
      return px < x - 3 ? '#5e5458' : px > x + 4 ? '#2e2628' : hash(px, py) < 0.08 ? '#463c40' : '#4e4448'
    })
    grid.rect(x - 10, 36, x + 10, 42, (px, py) => (py === 36 ? '#7a7074' : py === 42 ? '#221c1e' : px > x + 6 ? '#3a3236' : '#5e5458'))
    grid.rect(x - 10, FLOOR - 8, x + 10, FLOOR, (px, py) => (py === FLOOR - 8 ? '#6a6064' : px > x + 6 ? '#2e2628' : '#4a4044'))
  }

  // ── Torches in iron brackets, and the warm light they throw on the stone ──
  for (const x of [140, 260]) {
    grid.ellipse(x, 100, 46, 58, (px, py) => {
      const cell = grid.get(px, py)
      const glow = 1 - Math.hypot((px - x) / 46, (py - 100) / 58)
      return cell && cell !== VOID ? mix(cell, '#c8783a', glow * 0.38) : null
    })
    grid.rect(x - 2, 106, x + 2, 128, (px) => (px === x - 2 ? '#4a3a30' : px === x + 2 ? '#140c08' : '#2a1a10'))
    grid.rect(x - 5, 104, x + 5, 106, '#5a4a3a')
    grid.rect(x - 4, 128, x + 4, 130, '#3a3a40')
    grid.line(x - 4, 106, x - 6, 116, '#3a3a40')
    grid.line(x + 4, 106, x + 6, 116, '#2a2a30')
  }

  // ── Flagstones: big uneven slabs, each lit along one edge, with cracks, straw, and a puddle ──
  grid.rect(0, FLOOR, width - 1, height - 1, (x, y) => {
    const row = Math.floor((y - FLOOR) / 15)
    const slab = 28 + row * 6
    const across = Math.floor(x + (row % 2) * slab * 0.5 + row * 7) % slab
    const inRow = (y - FLOOR) % 15
    const tone = [0, -0.06, 0.04, -0.1][(Math.floor((x + (row % 2) * slab * 0.5 + row * 7) / slab) * 3 + row) % 4]
    if (inRow === 14 || across === 0) {
      return '#181214'
    }
    if (inRow === 0 || across === 1) {
      return shade('#443a3e', tone + 0.12)
    }
    return shade('#3a3034', hash(x, y) < 0.1 ? tone + 0.05 : tone)
  })
  for (const x of [140, 260]) {
    // Torchlight spilling across the floor below each torch.
    grid.ellipse(x, 250, 60, 18, (px, py) => {
      const cell = grid.get(px, py)
      const glow = 1 - Math.hypot((px - x) / 60, (py - 250) / 18)
      return cell ? mix(cell, '#b8703a', glow * 0.32) : null
    })
  }
  grid.ellipse(232, 276, 22, 5, (x, y) => (y < 275 ? '#3a4658' : hash(x, y) < 0.15 ? '#8aa0b8' : '#2a3442'))
  for (let index = 0; index < 40; index++) {
    const x = (index * 83 + 17) % width
    const y = FLOOR + 6 + ((index * 37) % 70)
    grid.line(x, y, x + 3 + (index % 3), y - 1 + (index % 2), index % 2 ? '#a88a3a' : '#7a6a32')
  }

  // ── Lanterns hanging from the vaults on chains, their light pooling on the floor below ──
  for (const x of [200, 80]) {
    for (let y = 40; y < 62; y += 3) {
      grid.rect(x, y, x, y + 1, '#4a4448')
    }
    grid.rect(x - 5, 62, x + 5, 64, '#3a2a1a')
    grid.rect(x - 4, 64, x + 4, 72, (px, py) => (px === x - 4 || px === x + 4 ? '#3a2a1a' : py < 67 ? '#fff0c0' : '#ffc56b'))
    grid.rect(x - 2, 72, x + 2, 74, '#3a2a1a')
    grid.ellipse(x, 242, 36, 8, (px, py) => {
      const cell = grid.get(px, py)
      const glow = 1 - Math.hypot((px - x) / 36, (py - 242) / 8)
      return cell ? mix(cell, '#d8a060', glow * 0.3) : null
    })
  }

  // ── Crates stacked in the arches, packed with new swords ──
  for (const [x, y, w, h, swords] of [
    [40, 184, 44, 40, 6],
    [88, 196, 36, 28, 0],
    [48, 152, 32, 32, 0],
    [172, 188, 48, 36, 7],
    [300, 180, 44, 44, 6],
    [344, 200, 36, 24, 0],
  ] as const) {
    prop(grid, (layer) => {
      layer.rect(x, y, x + w, y + h, (px, py) => {
        if ((py - y) % 9 === 8) {
          return '#3a2412'
        }
        return px < x + 4 ? '#8a6038' : px > x + w - 5 ? '#4e321a' : (px * 5 + py) % 17 === 0 ? '#6a4626' : '#74502c'
      })
      layer.line(x + 2, y + h - 2, x + w - 2, y + 2, '#5a3a1e')
      layer.line(x + 2, y + h - 3, x + w - 2, y + 1, '#8a6038')
      for (const [nx, ny] of [[x + 2, y + 2], [x + w - 2, y + 2], [x + 2, y + h - 2], [x + w - 2, y + h - 2]] as const) {
        layer.set(nx, ny, '#a8acb8')
      }
      for (let index = 0; index < swords; index++) {
        // A sword hilt standing up out of the straw: a leather grip, a steel crossguard, a brass pommel.
        const hx = x + 6 + index * 6
        layer.rect(hx, y - 11, hx + 1, y - 1, '#4a3420')
        layer.rect(hx - 2, y - 3, hx + 3, y - 2, '#c4ccd8')
        layer.rect(hx, y - 13, hx + 1, y - 12, '#d8a23a')
      }
      if (swords) {
        layer.rect(x + 2, y - 1, x + w - 2, y, (px) => (px % 3 ? '#c8a84a' : '#a88a3a'))
      }
    })
  }

  // ── Grain sacks tied at the neck, a barrel with a wine stain under it, and a rack of painted shields ──
  for (const [x, y] of [[128, 208], [140, 212], [116, 214]] as const) {
    prop(grid, (layer) => {
      layer.ellipse(x, y, 10, 12, (px, py) => {
        const tone = px < x - 3 ? '#d8c49a' : px > x + 4 ? '#a8946a' : '#c4b088'
        // Coarse sackcloth: a faint diagonal weave.
        return (px + py) % 4 === 0 ? shade(tone, -0.06) : tone
      })
      layer.rect(x - 3, y - 15, x + 3, y - 10, (px) => (px > x + 1 ? '#5a4a2a' : '#7a6a42'))
      layer.line(x - 4, y - 10, x + 4, y - 10, '#4a3a20')
    })
  }
  grid.ellipse(248, 226, 13, 4, (x, y) => ((x + y) % 3 === 0 ? '#5a1424' : '#3e0e1a'))
  prop(grid, (layer) => {
    layer.ellipse(244, 208, 14, 18, (x, y) => {
      if ([194, 222].includes(y) || Math.abs(y - 200) < 1 || Math.abs(y - 216) < 1) {
        return '#3a3a40'
      }
      return (x - 230) % 6 === 0 ? '#3a2412' : x < 236 ? '#8a5a32' : x > 252 ? '#4e3220' : '#6a4426'
    })
    layer.ellipse(244, 192, 12, 3, (x) => (x < 244 ? '#7a5230' : '#5a3a20'))
    layer.rect(250, 212, 252, 214, '#2a1a10')
  })
  prop(grid, (layer) => {
    layer.rect(270, 166, 298, 169, (x) => (x === 270 ? '#5a4030' : '#3a2a1a'))
    for (const [x, color] of [[274, '#2a5a9a'], [282, '#a8302a'], [290, '#3a7a3a']] as const) {
      layer.ellipse(x + 2, 180, 4, 9, (px, py) => (py < 173 ? '#e8b33a' : px === x + 2 ? '#e8b33a' : px < x + 1 ? shade(color, 0.15) : color))
    }
  })

  // ── Cobwebs strung across the corners of the arches ──
  for (const [x, y, flip] of [[28, 52, 1], [372, 52, -1], [148, 52, 1], [252, 52, -1]] as const) {
    for (let step = 0; step < 16; step++) {
      grid.set(x + step * flip, y, '#5a5258')
      grid.set(x, y + step, '#5a5258')
      grid.set(x + step * flip, y + step, '#8a8288')
    }
    for (const ring of [5, 10, 14]) {
      for (let t = 0; t <= ring; t++) {
        const [px, py] = [x + t * flip, y + ring - t + Math.round(Math.sin((t / ring) * Math.PI) * 1.5)]
        grid.set(px, py, '#7a7278')
      }
    }
  }
  return grid
}

/** Where each torch burns, for the flickering flames drawn over the cellar. */
export const CELLAR_TORCHES: readonly Point[] = [[70, 50], [130, 50]]

// ── The Grey Keep's great hall, cold and grey ───────────────────────────────

export function paintKeepHall(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  const FLOOR = 220
  // ── Grey stone walls, and a band of darker stone along the floor ──
  fineMasonry(grid, 0, 0, width - 1, FLOOR, '#4c4852', 22, 12)
  fineMasonry(grid, 0, FLOOR - 24, width - 1, FLOOR, '#3c3842', 26, 12)
  grid.rect(0, FLOOR - 25, width - 1, FLOOR - 24, '#5e5a64')

  // ── Three tall windows of leaded glass letting in grey snowlight; the middle one smashed ──
  for (const [x, broken] of [[68, false], [200, true], [332, false]] as const) {
    // A deep stone surround, then the glass in a diamond lattice.
    grid.rect(x - 20, 26, x + 20, 132, (px) => (px < x - 16 ? '#6a6670' : px > x + 16 ? '#2e2a34' : '#24202a'))
    grid.ellipse(x, 28, 20, 18, (px, py) => (py > 28 ? null : px < x - 16 ? '#6a6670' : '#24202a'))
    grid.rect(x - 15, 26, x + 15, 126, (px, py) => {
      if (broken && py < 76 && Math.abs(px - x + 2) < 12 - (py - 26) * 0.12 + Math.sin(py * 1.7) * 3) {
        return '#d8dce8'
      }
      const lattice = (px - x + py) % 10 === 0 || (px - x - py) % 10 === 0
      const glass = mix('#aab0c4', '#6a7088', (py - 26) / 100)
      return lattice ? '#3a3640' : hash(px, py) < 0.06 ? mix(glass, '#ffffff', 0.4) : glass
    })
    grid.ellipse(x, 28, 15, 13, (px, py) => (py > 28 ? null : (px - x + py) % 10 === 0 || (px - x - py) % 10 === 0 ? '#3a3640' : '#b8bed0'))
    grid.rect(x - 1, 16, x + 1, 126, '#2a2630')
    grid.rect(x - 15, 74, x + 15, 76, '#2a2630')
    // Snow heaped on the sill.
    grid.rect(x - 22, 128, x + 22, 132, (_px, py) => (py === 128 ? '#7a7680' : '#5a5660'))
    grid.ellipse(x, 128, 18, 3, (_px, py) => (py > 128 ? null : '#eef2f8'))
    if (broken) {
      // Jagged shards still in the frame, and the open sky beyond the hole.
      for (const [sx, sy, length] of [[x - 13, 30, 10], [x + 9, 34, 8], [x - 6, 70, 6]] as const) {
        grid.polygon([[sx, sy], [sx + 4, sy], [sx + 2, sy + length]], '#9aa0b4')
      }
    }
  }

  // ── Banners of the black keep, grey cloth hanging in tatters from iron poles, low enough to show below the vault ──
  for (const x of [132, 268]) {
    const top = 70
    grid.rect(x - 18, top - 4, x + 18, top - 2, (px) => (px === x - 18 || px === x + 18 ? '#2a2830' : '#5a5660'))
    grid.rect(x - 14, top, x + 14, top + 84, (px, py) => {
      // A ragged hem: torn into strips of different lengths.
      const strip = Math.floor((px - x + 14) / 4)
      if (py > top + 72 + ((strip * 7) % 11)) {
        return null
      }
      if ((px * 3 + py * 5) % 37 === 0) {
        return null
      }
      const fold = Math.sin((px - x) / 3)
      return fold > 0.6 ? '#9494a0' : fold < -0.6 ? '#62626e' : '#7c7c88'
    })
    // The black keep: a tower with three merlons and a gate.
    grid.rect(x - 6, top + 20, x + 6, top + 46, '#1c1c22')
    for (const cx of [x - 6, x - 1, x + 4]) {
      grid.rect(cx, top + 15, cx + 2, top + 19, '#1c1c22')
    }
    grid.rect(x - 2, top + 37, x + 2, top + 46, '#7c7c88')
    grid.ellipse(x, top + 37, 2, 2, (_px, py) => (py > top + 37 ? null : '#7c7c88'))
    grid.rect(x - 14, top + 2, x + 14, top + 2, '#a8a8b4')
  }

  // ── The cold hearth: a carved stone mantel, a black firebox, grey ash, and the antlers above ──
  grid.rect(160, 140, 240, FLOOR, (px, py) => (py < 146 ? '#6a6670' : px < 166 ? '#5c5862' : px > 234 ? '#2e2a34' : '#46424c'))
  grid.rect(156, 134, 244, 142, (px, py) => (py === 134 ? '#8a8690' : py === 142 ? '#2a2630' : (px - 156) % 11 === 0 ? '#4a4650' : '#6e6a74'))
  grid.rect(172, 160, 228, FLOOR, '#110e14')
  grid.ellipse(200, 160, 28, 10, (_px, py) => (py > 160 ? null : '#110e14'))
  fineMasonry(grid, 176, 170, 224, FLOOR - 6, '#1e1a22', 12, 8)
  grid.ellipse(200, 216, 22, 5, (px, py) => (hash(px, py) < 0.3 ? '#7a767a' : py < 215 ? '#5a565a' : '#48444a'))
  prop(grid, (layer) => {
    // Two cold logs, charred, and the iron firedogs they rest on.
    layer.rect(182, 204, 218, 208, (px, py) => (py === 204 ? '#3a2a20' : (px * 3 + py) % 7 === 0 ? '#1a1210' : '#2a1e18'))
    layer.rect(186, 198, 214, 202, (px, py) => (py === 198 ? '#3a2a20' : (px * 5 + py) % 9 === 0 ? '#1a1210' : '#2a1e18'))
    for (const x of [180, 220]) {
      layer.rect(x - 1, 196, x + 1, 214, '#3a3a42')
      layer.ellipse(x, 195, 2.5, 2.5, '#4a4a52')
    }
  }, SNOWLIGHT)
  prop(grid, (layer) => {
    // A stag's antlers on an oak plaque over the mantel.
    layer.rect(192, 122, 208, 132, (px) => (px < 196 ? '#7a5634' : px > 204 ? '#4a2e16' : '#5a3a1e'))
    for (const side of [-1, 1]) {
      layer.line(200 + side * 6, 124, 200 + side * 14, 108, '#d8c8a0')
      layer.line(200 + side * 7, 124, 200 + side * 15, 108, '#b8a880')
      layer.line(200 + side * 11, 116, 200 + side * 20, 114, '#d8c8a0')
      layer.line(200 + side * 13, 111, 200 + side * 13, 102, '#d8c8a0')
      layer.line(200 + side * 14, 108, 200 + side * 19, 100, '#d8c8a0')
    }
  }, SNOWLIGHT)

  // ── Flagstones, frosted near the windows ──
  grid.rect(0, FLOOR, width - 1, height - 1, (x, y) => {
    const row = Math.floor((y - FLOOR) / 16)
    const slab = 30 + row * 6
    const shifted = x + (row % 2) * slab * 0.5 + row * 9
    const inRow = (y - FLOOR) % 16
    const tone = [0, -0.06, 0.05, -0.1][(Math.floor(shifted / slab) * 3 + row) % 4]
    if (inRow === 15 || Math.floor(shifted) % slab === 0) {
      return '#201c26'
    }
    if (inRow === 0 || Math.floor(shifted) % slab === 1) {
      return shade('#4e4a56', tone + 0.12)
    }
    return shade('#423e4a', hash(x, y) < 0.1 ? tone + 0.05 : tone)
  })
  // Snow blown in under the broken window, in a drift that thins out across the floor.
  grid.ellipse(200, 224, 40, 6, (x, y) => {
    const depth = 1 - Math.hypot((x - 200) / 40, (y - 224) / 6)
    if (depth < 0.15 && hash(x, y) > depth * 5) {
      return null
    }
    return y < 222 ? '#f4f6fa' : depth > 0.5 ? '#e4e8f0' : '#c8ccda'
  })

  // ── The red carpet running down the hall to the hearth, edged in gold ──
  grid.polygon([[184, FLOOR], [216, FLOOR], [232, height], [168, height]], (x, y) => {
    const t = (y - FLOOR) / (height - FLOOR)
    const [left, right] = [184 - 16 * t, 216 + 16 * t]
    if (x - left < 2 || right - x < 2) {
      return '#c8a040'
    }
    if (x - left < 4 || right - x < 4) {
      return '#5a1a1e'
    }
    return (Math.floor(x / 4) + Math.floor(y / 4)) % 5 === 0 ? '#8a3030' : '#7a2a2a'
  })

  // ── A suit of armour standing guard by the hearth, a halberd at its side ──
  prop(grid, (layer) => {
    layer.ellipse(140, 168, 6, 8, (x) => (x < 138 ? '#b8c0cc' : x > 143 ? '#5a626e' : '#8a929e'))
    layer.rect(134, 166, 146, 168, '#1a1c22')
    layer.polygon([[130, 178], [150, 178], [148, 206], [132, 206]], (x, y) => (y === 192 ? '#3a3e48' : x < 136 ? '#a8b0bc' : x > 144 ? '#4a525e' : '#6a727e'))
    layer.ellipse(129, 180, 5, 4, '#8a929e')
    layer.ellipse(151, 180, 5, 4, '#5a626e')
    layer.rect(137, 180, 143, 188, '#7a2a2a')
    layer.rect(134, 206, 138, FLOOR, (x) => (x < 136 ? '#8a929e' : '#5a626e'))
    layer.rect(142, 206, 146, FLOOR, (x) => (x < 144 ? '#6a727e' : '#4a525e'))
    layer.rect(154, 152, 155, FLOOR, '#5a4632')
    layer.polygon([[150, 160], [154, 150], [159, 160], [154, 166]], '#c8d0dc')
    layer.polygon([[152, 146], [154, 138], [156, 146]], '#c8d0dc')
  }, SNOWLIGHT)

  // ── The long table down the middle of the hall: planks, a linen runner, carved legs ──
  prop(grid, (layer) => {
    layer.rect(40, 234, 360, 240, (x, y) => (y === 234 ? '#8a6a46' : (x - 40) % 40 === 0 ? '#3a2412' : (x * 7 + y * 3) % 23 === 0 ? '#6a4a2e' : '#5e4228'))
    layer.rect(40, 241, 360, 246, (x) => (x % 40 === 0 ? '#2a1a0e' : '#4a3220'))
    for (const x of [52, 348]) {
      layer.rect(x - 3, 246, x + 3, 282, (px, py) => ((py - 246) % 10 < 2 ? '#5a3e24' : px < x ? '#5a3e24' : '#3a2412'))
    }
    layer.rect(60, 233, 340, 234, (x) => (x % 12 < 1 ? '#c8a040' : '#d8d4c8'))
  }, SNOWLIGHT)
  prop(grid, (layer) => {
    // A goblet knocked over, wine spilled beside it.
    layer.rect(116, 228, 126, 232, (x) => (x < 119 ? '#d8dce8' : '#9aa4b4'))
    layer.ellipse(127, 230, 2, 3, '#c4ccd8')
  }, SNOWLIGHT)
  grid.ellipse(112, 233, 6, 1, '#6a1a2a')
  prop(grid, (layer) => {
    // The stack of letters, each sealed with a little blot of wax.
    for (const [index, dy] of [0, 2, 4].entries()) {
      layer.rect(238 + index, 226 + dy, 262 + index, 229 + dy, (x) => (x % 6 === 0 ? '#d0c4a8' : '#ece0c4'))
      layer.ellipse(250 + index, 227.5 + dy, 1.5, 1, '#7a7484')
    }
  }, SNOWLIGHT)
  for (const x of [100, 300]) {
    prop(grid, (layer) => {
      // A brass candlestick with a tall candle.
      layer.rect(x - 2, 224, x + 2, 233, (px) => (px < x ? '#e8c86a' : '#a88a2a'))
      layer.rect(x - 5, 232, x + 5, 233, '#a88a2a')
      layer.rect(x - 1, 214, x + 1, 223, (px) => (px < x ? '#fffaf0' : '#e0d8c8'))
      layer.set(x, 213, '#3a3030')
    }, SNOWLIGHT)
  }
  return grid
}

/** Where snow blows in through the broken window, for the flakes drawn over the hall. */
export const KEEP_SNOW: readonly Point[] = [[92, 20], [100, 26], [108, 18], [96, 34], [104, 40]]

// ── The Cinder Fen, burned and still smouldering ────────────────────────────

export function paintCinderFen(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  const WATER = 160
  const EMBERLIGHT: PropLight = { top: '#b89488', side: '#e8905a' }
  // ── A low sky choked with smoke, a sullen red glow along the horizon where the fen still smoulders ──
  grid.rect(0, 0, width - 1, WATER, bands([[0, '#221c22'], [30, '#2c2228'], [60, '#3a2a2e'], [96, '#523632'], [126, '#6e4436'], [148, '#8a5438']]))
  for (const [y, x0, length] of [[20, 0, 180], [40, 150, 250], [66, 30, 200], [90, 220, 180], [112, 0, 160]] as const) {
    // Smoke drifting in long, ragged bands.
    grid.rect(x0, y, x0 + length, y + 7, (x, py) => (hash(x, py) < 0.6 - Math.abs(py - y - 3.5) * 0.12 ? mix(grid.get(x, py) ?? '#2c2228', '#5a4a4e', 0.22) : null))
  }
  // Ash falling through the air.
  for (let index = 0; index < 70; index++) {
    grid.set((index * 113 + 7) % width, (index * 59 + 11) % WATER, index % 3 ? '#6a5a5c' : '#8a7a7a')
  }

  // ── The far shore: the burned houses of the fen, roofless shells, and stumps where the trees were ──
  grid.polygon([[0, 156], [40, 146], [88, 152], [140, 142], [200, 150], [260, 144], [320, 152], [400, 146], [400, 164], [0, 164]], '#1e181c')
  for (const [x, w, h] of [[30, 22, 16], [74, 18, 12], [150, 26, 18], [196, 16, 10], [330, 24, 14], [372, 14, 10]] as const) {
    // A house burned to its frame: two gable ends, a fallen ridge, black window holes, and an ember still glowing.
    const base = 150
    grid.rect(x, base - h, x + w, base, '#181216')
    grid.polygon([[x - 2, base - h], [x + w / 2, base - h - 8], [x + w + 2, base - h]], (px, py) => ((px + py) % 4 === 0 ? null : '#181216'))
    grid.rect(x + 4, base - h + 4, x + 7, base - h + 8, '#2e2026')
    grid.rect(x + w - 7, base - h + 4, x + w - 4, base - h + 8, '#2e2026')
    grid.set(x + Math.floor(w / 2), base - 1, '#e2602a')
  }
  for (let x = 4; x < width; x += 17) {
    grid.rect(x, 146 - (x % 5), x + 2, 152, '#141014')
  }

  // ── Black water: ripples, a mist lying on it, the red glow and the window's light reflected in it ──
  // Each row's water colour, and the glint a ripple catches there, worked out once per row rather than per pixel.
  const waterRows = Array.from({ length: height - WATER }, (_, row) => {
    const base = mix('#1e181a', '#0e0a0c', row / 140)
    return { base, glint: mix(base, '#6a4436', 0.35 * Math.max(0, 1 - row / 140)) }
  })
  grid.rect(0, WATER, width - 1, height - 1, (x, y) => {
    const { base, glint } = waterRows[y - WATER]
    if (Math.sin(x / 9 + y * 0.9) + Math.sin(x / 23 - y * 0.4) > 1.6) {
      return glint
    }
    return hash(x, y) < 0.01 ? '#3a2a28' : base
  })
  for (const [y, x0, length] of [[166, 0, 400], [176, 40, 300], [190, 120, 220]] as const) {
    grid.rect(x0, y, x0 + length, y + 3, (x, py) => {
      const cell = grid.get(x, py)
      return cell && hash(x, py) < 0.5 ? mix(cell, '#5a4a52', 0.3) : null
    })
  }
  // The lit window, broken into shimmering streaks on the water under the hut.
  for (let row = 0; row < 10; row++) {
    const y = 228 + row * 3
    const half = Math.max(1, 6 - row * 0.5 + Math.sin(row * 2.3) * 2)
    const sway = Math.round(Math.sin(row * 1.7) * 2)
    grid.rect(Math.round(250 - half) + sway, y, Math.round(250 + half) + sway, y, (x) => {
      const cell = grid.get(x, y) ?? '#141012'
      return mix(cell, row % 3 === 0 ? '#ffb456' : '#c86a2e', 0.6 - row * 0.05)
    })
  }

  // ── Dead trees, blackened and leaning out of the water, cracks in the bark still glowing ──
  for (const [x, tall, lean] of [[32, 120, -8], [104, 88, 6], [336, 112, 10], [376, 80, -4]] as const) {
    prop(grid, (layer) => {
      const top = 216 - tall
      layer.polygon([[x - 4, 216], [x + 5, 216], [x + lean + 2, top], [x + lean - 1, top]], (px) => (px < x + lean * 0.5 - 1 ? '#2a2024' : '#120e10'))
      // Branches: forked, bare, snapped off short.
      for (const [from, dx, dy] of [[0.6, 18, -14], [0.4, -16, -10], [0.78, -10, -12], [0.3, 12, -6]] as const) {
        const [bx, by] = [x + lean * from, 216 - tall * from]
        layer.line(bx, by, bx + dx, by + dy, '#141012')
        layer.line(bx, by + 1, bx + dx, by + dy + 1, '#221a1e')
        layer.line(bx + dx * 0.6, by + dy * 0.6, bx + dx * 0.6 + Math.sign(dx) * 5, by + dy * 0.6 - 7, '#141012')
      }
      for (const fraction of [0.2, 0.5]) {
        const cy = Math.round(216 - tall * fraction)
        layer.line(x + lean * fraction, cy, x + lean * fraction + 1, cy + 4, '#e2602a')
        layer.set(Math.round(x + lean * fraction), cy + 1, '#ffb456')
      }
    }, EMBERLIGHT)
    // The tree's reflection, broken by the ripples.
    for (let y = 218; y < 218 + tall * 0.5; y += 2) {
      const fade = 0.55 * (1 - (y - 218) / (tall * 0.5))
      grid.rect(Math.round(x - 2 + Math.sin(y) * 2), y, Math.round(x + 3 + Math.sin(y) * 2), y, (px) => (hash(px, y) < 0.75 ? mix(grid.get(px, y) ?? '#141012', '#040304', fade) : null))
    }
  }

  // ── The Witch's hut on stilts, the last one standing ──
  prop(grid, (layer) => {
    for (const x of [236, 252, 280, 296]) {
      layer.rect(x, 168, x + 3, 226, (px, py) => (py > 214 ? '#1a1210' : px === x ? '#4a3626' : '#2a1e18'))
    }
    layer.line(236, 196, 299, 210, '#3a2a20')
    layer.line(236, 210, 299, 196, '#3a2a20')
    // Walls of weathered planks, scorched black along the bottom, a lit window and a dark door.
    layer.rect(224, 132, 308, 172, (x, y) => {
      if (x % 9 === 0) {
        return '#2e221a'
      }
      const scorch = y > 160 && hash(x, y) < (y - 160) / 14
      if (scorch) {
        return '#1a1412'
      }
      return (x * 3 + y * 7) % 19 === 0 ? '#3e2e22' : x < 230 ? '#6a503a' : x > 302 ? '#3e2e22' : '#56402e'
    })
    layer.rect(242, 142, 258, 158, '#2a1e18')
    layer.rect(244, 144, 256, 156, (x, y) => (x === 250 || y === 150 ? '#3a2a22' : y < 148 ? '#ffd890' : '#ffb456'))
    layer.rect(276, 148, 292, 172, (x) => (x === 276 || x === 292 ? '#3a2a22' : '#140e0c'))
    layer.set(289, 160, '#c8a040')
    // A sagging roof of shingles, ragged where it burned.
    layer.polygon([[216, 136], [266, 92], [316, 136]], (x, y) => {
      if (y > 130 && x > 300 && hash(x, y) < 0.5) {
        return null
      }
      const shingle = y % 6 === 5 || (x + Math.floor(y / 6) * 4) % 8 === 0
      return shingle ? '#1e181c' : x < 266 ? '#3e3438' : '#2c2428'
    })
    layer.line(216, 136, 266, 92, '#4a4044')
    // The chimney, leaning a little.
    layer.rect(288, 92, 297, 116, (x, y) => (y % 5 === 4 || (x + Math.floor(y / 5) * 3) % 6 === 0 ? '#2a201c' : x < 291 ? '#5a4a40' : '#3e322c'))
    layer.rect(286, 90, 299, 92, '#4a3e36')
    // The porch, its rail, and the steps down to the water.
    layer.rect(262, 172, 306, 176, (x) => (x % 7 === 0 ? '#2a1e18' : '#4a3628'))
    layer.rect(262, 160, 263, 172, '#3a2a20')
    layer.rect(262, 162, 274, 163, '#3a2a20')
    for (let step = 0; step < 6; step++) {
      layer.rect(304 + step * 6, 176 + step * 8, 312 + step * 6, 178 + step * 8, '#3a2a20')
    }
    // Herbs drying under the eaves.
    for (const x of [228, 236]) {
      layer.line(x, 134, x, 138, '#5a4a3a')
      layer.ellipse(x, 142, 2, 4, (px) => (px < x ? '#6a9a4a' : '#4a7a3a'))
    }
  }, EMBERLIGHT)
  // Her jars along the porch rail: amber and green, dusty, a moth fluttering in one.
  for (const [x, color] of [[266, '#c8963a'], [272, '#5a8a5a'], [278, '#b07a3a'], [284, '#5a8a5a'], [290, '#c8963a']] as const) {
    prop(grid, (layer) => {
      layer.rect(x, 165, x + 3, 171, (px, py) => (py === 165 ? '#5a4a3a' : px === x ? mix(color, '#ffffff', 0.3) : color))
      if (x === 278) {
        layer.set(x + 2, 168, '#f4ead0')
      }
    }, EMBERLIGHT)
  }

  // ── A little rowboat tied to the stilts, and the lily pads the fire couldn't reach, dim fungi glowing on them ──
  prop(grid, (layer) => {
    layer.polygon([[192, 200], [232, 200], [226, 210], [198, 210]], (x, y) => (y === 200 ? '#8a6a46' : (y - 200) % 3 === 2 ? '#3a2614' : x < 210 ? '#6a4a2a' : '#4e3620'))
    layer.rect(204, 202, 220, 203, '#3a2614')
    layer.line(216, 201, 222, 196, '#7a5a3a')
  }, EMBERLIGHT)
  grid.line(232, 200, 237, 190, '#8a7a5a')
  grid.ellipse(212, 212, 22, 2, (x) => (x % 3 ? '#0a0608' : null))
  for (const [x, y] of [[120, 236], [168, 256], [208, 228], [300, 248]] as const) {
    prop(grid, (layer) => {
      layer.ellipse(x, y, 9, 3, (px, py) => (px > x + 4 && py < y ? null : px < x ? '#2a4a36' : '#1e3a2c'))
      layer.line(x, y, x + 7, y - 2, '#14261c')
    }, EMBERLIGHT)
    for (const [dx, dy] of [[-3, -3], [1, -4], [4, -3]] as const) {
      grid.rect(x + dx, y + dy, x + dx + 1, y + dy + 1, '#5ac8b0')
    }
  }

  // ── The near bank: black mud, burned reeds, and a cattail or two ──
  grid.rect(0, 274, width - 1, height - 1, (x, y) => (hash(x, y) < 0.15 ? '#2a2020' : y < 276 ? '#2e2424' : '#1a1412'))
  for (let x = 0; x < width; x += 3) {
    const tall = 10 + ((x * 7) % 16)
    const tip = x + ((x % 5) - 2) * 2
    grid.line(x, height - 1, tip, height - 1 - tall, x % 2 ? '#0e0a0c' : '#1e1618')
    if (x % 27 === 0) {
      grid.rect(tip - 1, height - 1 - tall - 6, tip, height - 1 - tall, '#3a2418')
    }
  }
  return grid
}

/** Where embers rise off the fen, for the sparks drawn over it. */
export const FEN_EMBERS: readonly Point[] = [[30, 120], [74, 112], [96, 126], [160, 118], [182, 128], [60, 132]]

// ── Gorrak's broken war camp on the Red Steppe, at sunset ───────────────────

export function paintSteppeCamp(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  const HORIZON = 168
  const [sunX, sunY] = [300, 164]
  // ── A bleeding sunset over the open steppe, one smooth blend, the sun low on the right ──
  grid.rect(0, 0, width - 1, HORIZON, smoothBands([[0, '#2a1628'], [36, '#4a1e30'], [72, '#6a2a34'], [108, '#a8402e'], [140, '#d86a2e'], [168, '#f0a04a']]))
  for (const [y, x0, length] of [[60, 120, 160], [92, 20, 140], [120, 200, 180]] as const) {
    for (let x = x0; x < x0 + length; x++) {
      const thick = Math.round(1 + Math.sin(((x - x0) / length) * Math.PI) * 2)
      for (let row = 0; row < thick; row++) {
        if (hash(x, y + row) < 0.85) {
          grid.set(x, y + row, row === thick - 1 ? mix('#ffb868', '#a8402e', y / 220) : '#5a2434')
        }
      }
    }
  }
  grid.ellipse(sunX, sunY, 54, 54, (x, y) => {
    const fade = 1 - Math.hypot(x - sunX, y - sunY) / 54
    return y <= HORIZON && fade * 0.8 > bayer(x, y) ? mix(grid.get(x, y) ?? '#d86a2e', '#ffd27a', fade * 0.5) : null
  })
  grid.ellipse(sunX, sunY, 26, 26, (x, y) => (y > HORIZON ? null : Math.hypot(x - sunX, y - sunY) > 21 ? '#ffd27a' : '#fff1c4'))

  // ── Low hills, horses grazing on them, and the rust-red grass sea running to the horizon ──
  const hills = (x: number) => HORIZON - 6 + Math.sin(x / 40) * 5 + Math.sin(x / 13) * 1.5
  grid.rect(0, HORIZON - 14, width - 1, 184, (x, y) => (y < hills(x) ? null : y < hills(x) + 2 && x > 220 ? '#8a4a32' : '#4a2a22'))
  for (const [x, grazing] of [[104, true], [124, false], [256, true]] as const) {
    const ground = Math.round(hills(x)) + 2
    grid.ellipse(x, ground - 5, 6, 2.5, '#2a1418')
    grid.polygon(grazing ? [[x + 4, ground - 6], [x + 9, ground - 1], [x + 7, ground]] : [[x + 4, ground - 6], [x + 8, ground - 11], [x + 9, ground - 9]], '#2a1418')
    for (const leg of [x - 4, x - 2, x + 2, x + 4]) {
      grid.rect(leg, ground - 3, leg, ground, '#2a1418')
    }
    grid.line(x - 6, ground - 6, x - 8, ground - 2, '#2a1418')
  }
  grid.rect(0, 180, width - 1, height - 1, (x, y) => {
    const base = y < 216 ? '#8a3a24' : y < 256 ? '#7a321e' : '#6a2a1a'
    const blade = hash(x, Math.floor(y / 2)) < 0.16
    // The grass catches the low sun on the side facing it.
    const lit = x > 200 && hash(y, x) < 0.12
    return lit ? '#c8683a' : blade ? (hash(y, x) < 0.5 ? '#a8502e' : '#5a2216') : base
  })

  // ── Prayer flags strung between the tents ──
  for (const [from, to] of [[[152, 160], [236, 168]], [[236, 168], [290, 184]], [[100, 172], [152, 160]]] as const) {
    for (let step = 0; step <= 24; step++) {
      const t = step / 24
      const x = Math.round(from[0] + (to[0] - from[0]) * t)
      const y = Math.round(from[1] + (to[1] - from[1]) * t + 6 * Math.sin(Math.PI * t))
      grid.set(x, y, '#3a2a1e')
      if (step % 3 === 0) {
        grid.polygon([[x, y + 1], [x + 5, y + 1], [x + 2, y + 7]], ['#c8302a', '#e8c040', '#2a6aaa', '#3a8a4a'][(step / 3) % 4])
      }
    }
  }

  // ── Round felt tents: a domed roof with its ribs showing, a lattice wall, a painted door, a smoke hole, a pennant ──
  for (const [x, y, size, banded] of [[364, 196, 32, false], [152, 188, 26, false], [236, 196, 28, true], [100, 204, 30, false], [292, 210, 22, true]] as const) {
    prop(grid, (layer) => {
      const dome = size * 0.75
      layer.ellipse(x, y, size, dome, (px, py) => {
        if (py > y) {
          return null
        }
        // Ribs of the roof running down from the crown.
        const rib = Math.abs(((Math.atan2(py - y, px - x) + Math.PI) * 6) % 1) < 0.08
        return rib ? '#8a6a44' : px < x - size * 0.3 ? '#a8885a' : px > x + size * 0.4 ? '#e8c898' : '#c8a878'
      })
      layer.rect(x - size, y, x + size, y + 12, (px, py) => {
        if (banded && py === y + 3) {
          return Math.floor(px / 3) % 2 ? '#2a5a9a' : '#e8b33a'
        }
        const lattice = (px + py) % 6 === 0 || (px - py + 600) % 6 === 0
        return lattice ? '#8a6a44' : px < x - size * 0.3 ? '#a8885a' : px > x + size * 0.4 ? '#d8b888' : '#b8986a'
      })
      layer.rect(x - 5, y - 2, x + 5, y + 12, (px, py) => (px === x - 5 || px === x + 5 || py === y - 2 ? '#3a2412' : (px + py) % 4 === 0 ? '#c84a2a' : '#a8281e'))
      layer.ellipse(x, y - dome, 5, 2, '#3a2412')
      layer.rect(x - 1, Math.round(y - dome - 14), x, Math.round(y - dome - 2), '#3a2a1e')
      layer.polygon([[x + 1, y - dome - 14], [x + 10, y - dome - 11], [x + 1, y - dome - 8]], banded ? '#2a5a9a' : '#a8281e')
    })
  }

  // ── A totem pole crowned with a horned skull and feathers ──
  prop(grid, (layer) => {
    layer.rect(114, 148, 121, 224, (x, y) => {
      const band = y % 16
      return band < 4 ? '#a8302a' : band < 7 ? '#2a5a9a' : x < 117 ? '#8a6a3a' : '#6a4a2a'
    })
    for (const y of [168, 196]) {
      // Carved faces down the pole.
      layer.rect(115, y, 116, y + 1, '#2a1a12')
      layer.rect(119, y, 120, y + 1, '#2a1a12')
      layer.rect(116, y + 4, 119, y + 5, '#2a1a12')
    }
    layer.ellipse(117, 142, 8, 6, (x) => (x < 117 ? '#f4ecd0' : '#c8bca0'))
    layer.rect(112, 142, 114, 143, '#2a1a12')
    layer.rect(120, 142, 122, 143, '#2a1a12')
    layer.line(110, 138, 102, 128, '#f4ecd0')
    layer.line(110, 139, 102, 129, '#c8bca0')
    layer.line(124, 138, 132, 128, '#f4ecd0')
    layer.line(124, 139, 132, 129, '#c8bca0')
    for (const [x, color] of [[110, '#e8c040'], [124, '#c8302a']] as const) {
      layer.rect(x, 152, x + 1, 166, color)
    }
  })

  // ── A trampled banner in the grass, and the war drum Gorrak sits on ──
  prop(grid, (layer) => {
    layer.polygon([[220, 248], [280, 236], [284, 252], [224, 264]], (x, y) => {
      const fold = Math.sin((x - 220) / 7 + y / 18)
      return fold > 0.5 ? '#c83a2e' : fold < -0.5 ? '#6e1a14' : '#a8281e'
    })
    layer.line(224, 256, 280, 244, '#6e1a14')
    layer.ellipse(252, 249, 4, 4, '#f4ecd0')
    layer.line(204, 266, 224, 256, '#5a3a24')
  })
  prop(grid, (layer) => {
    layer.rect(184, 264, 216, 280, (px, py) => {
      const zig = (px + (py - 264) * 2) % 8
      return (px - 184) % 6 === 0 && py > 266 ? '#d8c8a0' : zig < 3 ? '#f4ecd0' : zig < 6 ? '#a8281e' : '#6a1a14'
    })
    layer.ellipse(200, 264, 16, 5, (x) => (x < 200 ? '#e8d8b0' : '#f8ecc8'))
    layer.ellipse(200, 280, 16, 4, '#3a2212')
  })

  // ── A spit of meat over a little fire; the flames are drawn over the scene so they can dance ──
  prop(grid, (layer) => {
    layer.line(260, 240, 292, 240, '#4a3a2a')
    for (const x of [260, 292]) {
      layer.line(x - 3, 254, x, 240, '#4a3a2a')
      layer.line(x + 3, 254, x, 240, '#4a3a2a')
    }
    layer.ellipse(276, 241, 8, 4, (x, y) => (y < 240 ? '#c87a3e' : x < 276 ? '#a85a2e' : '#7a3a1e'))
    for (let index = 0; index < 6; index++) {
      const angle = (index / 6) * Math.PI
      layer.ellipse(276 + Math.cos(angle) * 9, 254 + Math.sin(angle) * 2, 2, 1.5, '#6a5a52')
    }
  })

  // ── A hide stretched to dry on a frame of poles, between the tents ──
  prop(grid, (layer) => {
    for (const x of [180, 206]) {
      layer.rect(x, 192, x + 1, 230, '#4a3220')
    }
    layer.rect(178, 194, 208, 195, '#4a3220')
    layer.polygon([[184, 198], [202, 197], [204, 212], [200, 224], [186, 225], [182, 212]], (x, y) => ((x * 3 + y) % 11 === 0 ? '#8a6a48' : x < 190 ? '#c8a478' : '#a8845a'))
    for (const [x0, y0, x1, y1] of [[181, 196, 184, 199], [207, 196, 202, 198], [181, 228, 186, 225], [207, 228, 200, 224]] as const) {
      layer.line(x0, y0, x1, y1, '#d8c8a0')
    }
  })

  // ── An open chest by the totem, spilling fresh gold: every coin stamped with a tiny moth ──
  prop(grid, (layer) => {
    layer.rect(132, 228, 162, 246, (x, y) => (y === 236 ? '#c8a040' : x === 132 || x === 162 ? '#3a2412' : (x - 132) % 10 === 0 ? '#4a2e16' : x < 140 ? '#8a5a32' : '#6a4426'))
    // The lid thrown back.
    layer.polygon([[132, 228], [136, 214], [166, 214], [162, 228]], (x, y) => (y === 214 ? '#c8a040' : x < 142 ? '#7a5030' : '#5a3a20'))
    layer.rect(144, 236, 150, 240, '#c8a040')
    // Gold heaped in the chest and spilling down its front onto the grass.
    layer.ellipse(147, 228, 14, 5, (x, y) => (y > 228 ? null : hash(x, y) < 0.3 ? '#fff1a8' : (x + y) % 3 === 0 ? '#d8a02a' : '#ffd24a'))
    for (const [x, y] of [[164, 244], [168, 248], [172, 246], [160, 250], [176, 250], [166, 252], [156, 248]] as const) {
      layer.ellipse(x, y, 2, 1, '#ffd24a')
      layer.set(x, y, '#a8781a')
    }
    // One big coin leaning on the chest, its moth stamp plain to see.
    layer.ellipse(170, 238, 5, 5, (x, y) => (Math.hypot(x - 170, y - 238) > 4 ? '#c8901a' : '#ffd24a'))
    for (const [dx, dy] of [[-2, -1], [-1, 0], [1, 0], [2, -1], [-1, 1], [1, 1], [0, 0], [0, -1]] as const) {
      layer.set(170 + dx, 238 + dy, '#a8701a')
    }
  })

  // ── Camp life: a big cauldron bubbling on a tripod, baskets of dried meat, a dog asleep by the drum ──
  prop(grid, (layer) => {
    for (const [x0, x1] of [[294, 306], [318, 306], [306, 306]] as const) {
      layer.line(x0, 254, x1, 212, '#4a3a2a')
    }
    layer.line(306, 212, 306, 222, '#3a3a40')
    layer.ellipse(306, 234, 13, 11, (x, y) => (y < 226 ? null : x < 300 ? '#5a5a62' : x > 312 ? '#2e2e34' : '#44444c'))
    layer.ellipse(306, 226, 12, 3, (x, y) => (hash(x, y) < 0.3 ? '#c8d0a0' : '#8a9a6a'))
    layer.rect(293, 224, 319, 225, '#6a6a72')
    for (let index = 0; index < 5; index++) {
      const angle = (index / 5) * Math.PI
      layer.ellipse(306 + Math.cos(angle) * 10, 250 + Math.sin(angle) * 2, 2, 1.5, '#6a5a52')
    }
  })
  grid.ellipse(306, 248, 6, 2, (x) => (x % 2 ? '#ffb456' : '#e2602a'))
  for (const [x, y] of [[262, 276], [276, 280]] as const) {
    prop(grid, (layer) => {
      layer.rect(x - 6, y - 6, x + 6, y + 4, (px, py) => ((px + py) % 3 === 0 ? '#8a6a3a' : py % 2 ? '#c8a060' : '#a8844a'))
      layer.ellipse(x, y - 6, 6, 2, (px) => (px % 3 ? '#8a3a24' : '#6a2a1a'))
    })
  }
  prop(grid, (layer) => {
    // A shaggy camp dog curled up asleep: a round back, its head resting on its paws, one ear up, a bushy tail
    // wrapped round to its nose.
    layer.ellipse(232, 276, 10, 7, (x, y) => (y < 272 ? '#b08a5a' : (x + y) % 4 === 0 ? '#6a4a30' : x < 228 ? '#9a7048' : '#7a5636'))
    layer.ellipse(243, 279, 5, 4, (_x, y) => (y < 277 ? '#b08a5a' : '#8a6440'))
    layer.polygon([[241, 276], [242, 270], [245, 275]], '#6a4428')
    layer.polygon([[246, 278], [251, 279], [250, 282], [246, 282]], '#8a6440')
    layer.set(250, 280, '#2a1a12')
    layer.line(242, 279, 244, 279, '#2a1a12')
    layer.rect(238, 282, 252, 283, '#a07a50')
    layer.polygon([[222, 278], [226, 284], [240, 285], [246, 284], [232, 282]], (x) => (x > 238 ? '#e8d0a8' : '#c09a68'))
  })

  // ── Taller grass right in front, bending in the wind ──
  for (let x = 0; x < width; x += 2) {
    const tall = 8 + ((x * 13) % 12)
    grid.line(x, height - 1, x + 3, height - 1 - tall, x % 4 ? (x > 200 ? '#c86a3a' : '#b0582e') : '#7a321e')
  }
  return grid
}

/** Where seeds blow across the steppe, for the wind drawn over it. */
export const STEPPE_WIND: readonly Point[] = [[20, 96], [60, 110], [110, 100], [40, 124], [150, 116], [90, 140]]

// ── The old toll fort on the Salt Road, in hard white morning light ─────────

export function paintSaltRoad(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  const HORIZON = 152
  const [sunX, sunY] = [262, 148]
  const DUSK: PropLight = { top: '#ffd0a0', side: '#f0a070' }
  // ── A sunset sky in pink and gold, the sun sinking behind the far shore ──
  const sky = smoothBands([[0, '#2a2048'], [40, '#4a2a5a'], [80, '#7a3a6a'], [112, '#c85a6a'], [136, '#f0a070'], [152, '#f8d0a0']])
  grid.rect(0, 0, width - 1, HORIZON, sky)
  for (const [y, x0, length] of [[50, 40, 170], [74, 210, 170], [98, 20, 140], [118, 230, 150]] as const) {
    for (let x = x0; x < x0 + length; x++) {
      const thick = Math.round(1 + Math.sin(((x - x0) / length) * Math.PI) * 2.5)
      for (let row = 0; row < thick; row++) {
        if (hash(x, y + row) < 0.85) {
          grid.set(x, y + row, row === thick - 1 ? '#ffc890' : mix('#8a3a6a', '#c85a6a', y / 130))
        }
      }
    }
  }
  grid.ellipse(sunX, sunY, 50, 50, (x, y) => {
    const fade = 1 - Math.hypot(x - sunX, y - sunY) / 50
    return y <= HORIZON && fade * 0.8 > bayer(x, y) ? mix(grid.get(x, y) ?? '#f0a070', '#fff0c0', fade * 0.5) : null
  })
  grid.ellipse(sunX, sunY, 18, 18, (x, y) => (y > HORIZON - 4 ? null : Math.hypot(x - sunX, y - sunY) > 14 ? '#ffe0a0' : '#fff6d8'))
  // The far shore: low violet hills, the sun just touching them.
  grid.polygon([[0, 146], [80, 138], [170, 146], [240, 140], [320, 144], [400, 138], [400, 154], [0, 154]], (x, y) => (y < 143 && x > 220 ? '#8a5068' : '#6a3a58'))

  // ── The salt lake: a mirror of the sky, rippled in long lines, the sun's road of light shimmering across it ──
  grid.rect(0, 154, width - 1, height - 1, (x, y) => {
    const mirrored = Math.max(0, 2 * HORIZON - y)
    const ripple = Math.sin(y * 1.3 + Math.sin(x / 19) * 2)
    const reflected = mix(sky(x + Math.round(ripple * 2), mirrored), '#e898a8', 0.25)
    if (ripple > 0.85 && hash(x, y) < 0.6) {
      return mix(reflected, '#ffffff', 0.25)
    }
    return (y - 154) % 7 === 0 && hash(x, y) < 0.5 ? shade(reflected, -0.06) : reflected
  })
  for (let y = 156; y < 236; y++) {
    // The sun's reflection: a column of broken gold streaks widening toward you.
    const half = 6 + (y - 156) * 0.18
    for (let x = Math.round(sunX - half); x <= Math.round(sunX + half); x++) {
      if (hash(x, y) < 0.45 - (y - 156) / 300 && Math.sin(y * 1.7 + x * 0.3) > 0) {
        grid.set(x, y, hash(y, x) < 0.5 ? '#fff0c0' : '#ffc890')
      }
    }
  }

  // ── The toll fort on its island, out on the lake, and its reflection beneath it ──
  const fort = (layer: PixelGrid) => {
    const stone = (x: number, y: number) => (y % 6 === 5 || (x + Math.floor(y / 6) * 5) % 12 === 0 ? '#6a4a5a' : x < 170 ? '#b8909a' : '#9a7480')
    layer.rect(160, 124, 240, 166, stone)
    for (let x = 160; x < 240; x += 10) {
      layer.rect(x, 118, x + 5, 123, stone)
    }
    for (const x of [148, 236]) {
      layer.rect(x, 104, x + 16, 166, stone)
      layer.polygon([[x - 3, 104], [x + 8, 88], [x + 19, 104]], (px) => (px < x + 8 ? '#8a4a5a' : '#6a3a4a'))
      layer.rect(x + 6, 116, x + 9, 122, '#ffc870')
    }
    layer.rect(190, 140, 210, 166, '#3a2030')
    layer.ellipse(200, 140, 10, 8, (_x, y) => (y > 140 ? null : '#3a2030'))
    layer.rect(194, 150, 206, 166, '#ffb860')
    for (const x of [172, 222]) {
      layer.rect(x, 132, x + 3, 137, '#ffc870')
    }
    layer.rect(199, 70, 200, 118, '#3a2a2e')
    layer.polygon([[201, 70], [228, 76], [221, 82], [228, 88], [201, 92]], (x, y) => ((x + y) % 7 === 0 ? '#a8822a' : x < 212 ? '#f0c860' : '#d8a848'))
  }
  // The island: a low bank of white salt round the fort's feet.
  grid.ellipse(200, 168, 66, 8, (x, y) => (y < 166 ? '#fbf0ea' : x > 210 ? '#d8c0c4' : '#ecdcdc'))
  prop(grid, fort, DUSK)
  // The reflection, upside down below the island, darker and broken by ripples.
  const reflection = new PixelGrid(width, height)
  fort(reflection)
  for (let y = 172; y < 236; y++) {
    const source = 2 * 170 - y
    const sway = Math.round(Math.sin(y * 0.9) * 1.5)
    for (let x = 140; x < 260; x++) {
      const cell = reflection.get(x - sway, source)
      if (cell && (y - 172) % 5 !== 4) {
        grid.set(x, y, mix(mix(cell, grid.get(x, y) ?? '#c86a7a', 0.5), '#8a4a6a', 0.2 + (y - 172) * 0.006))
      }
    }
  }

  // ── Salt pans filling the near shore: shallow pools in pink, coral and white, walled by low banks of salt that run
  //    away toward the fort, so the whole field lies flat and recedes into the distance ──
  grid.rect(0, 190, width - 1, height - 1, (x, y) => {
    const depth = y - 168
    const across = (x - 200) / depth
    const row = 240 / depth
    const [column, band] = [Math.floor(across / 0.9), Math.floor(row)]
    const fade = Math.min(1, (y - 190) / 14)
    const wallAcross = ((((across / 0.9) % 1) + 1) % 1) * 0.9 * depth < 1.2
    const wallDown = (row % 1) * (depth * depth) / 240 < 1.1
    if (wallAcross || wallDown) {
      return fade > bayer(x, y) ? (y > 250 && wallDown ? '#e8d8d8' : '#fbf4ee') : null
    }
    const water = ['#f0a0b0', '#e88a90', '#f8d8d8', '#f4b8a8', '#eaa0a8'][Math.floor(hash(column + 50, band + 50) * 5)]
    // Each pool catches the sky's glow on its far side.
    const glow = Math.max(0, 0.3 - (row % 1) * 0.3)
    const color = hash(x, y) < 0.04 ? '#ffffff' : mix(water, '#fff0e0', glow)
    return fade > bayer(x, y) ? color : null
  })

  // ── The causeway: the Salt Road itself, running white across the lake to the fort's gate ──
  grid.polygon([[192, 168], [208, 168], [252, height], [148, height]], (x, y) => {
    const t = (y - 168) / (height - 168)
    const [left, right] = [192 - 44 * t, 208 + 44 * t]
    if (x - left < 1.5 + t * 2 || right - x < 1.5 + t * 2) {
      return '#c8a8b0'
    }
    return hash(x, y) < 0.05 ? '#e8d8d8' : x < (left + right) / 2 ? '#fbf4ee' : '#f0e4e0'
  })
  for (let y = 176; y < height; y += 12) {
    const t = (y - 168) / (height - 168)
    for (const x of [192 - 44 * t - 4, 208 + 44 * t + 4]) {
      // Marker posts along the causeway, a little taller the nearer they stand.
      grid.rect(Math.round(x), y - Math.round(3 + t * 8), Math.round(x) + Math.round(t * 2), y, '#5a3a3a')
    }
  }

  // ── The Company's banner, torn down and trampled on the causeway ──
  prop(grid, (layer) => {
    layer.polygon([[182, 270], [222, 262], [226, 276], [186, 284]], (x, y) => {
      const fold = Math.sin((x - 182) / 6 + y / 14)
      return fold > 0.5 ? '#4a6a9a' : fold < -0.5 ? '#2a3a5a' : '#3a5280'
    })
    layer.ellipse(204, 273, 4, 3, '#f4eedc')
    layer.line(164, 286, 186, 276, '#5a3a24')
  }, DUSK)

  // ── Wading birds standing in the pans: long legs, curved necks, pink against the pink water ──
  for (const [x, y, facing] of [[96, 232, 1], [118, 240, -1], [312, 236, -1], [290, 256, 1]] as const) {
    prop(grid, (layer) => {
      layer.line(x, y, x, y - 12, '#c86a7a')
      layer.line(x + 2 * facing, y, x + 2 * facing, y - 12, '#c86a7a')
      layer.ellipse(x + facing, y - 15, 5, 3, (px) => (px * facing < (x + facing) * facing ? '#f8b8c0' : '#e8909c'))
      layer.line(x + 4 * facing, y - 16, x + 6 * facing, y - 24, '#f0a0ac')
      layer.ellipse(x + 6 * facing, y - 25, 1.5, 1.5, '#f8b8c0')
      layer.line(x + 7 * facing, y - 25, x + 9 * facing, y - 23, '#3a2a2e')
    }, DUSK)
  }
  return grid
}

// ── Your army's camp at night, around the fire ──────────────────────────────

export function paintCampNight(): PixelGrid {
  return paintCamp(true)
}

/** The same camp on the night of the raid: no lanterns or aurora, smoke over it, and dropped torches by the gate. */
export function paintCampRaid(): PixelGrid {
  const grid = paintCamp(false)
  for (const [x, y] of [[192, 236], [208, 248], [284, 240], [116, 264]] as const) {
    grid.line(x, y, x + 12, y - 4, '#3a2412')
    grid.line(x, y + 1, x + 12, y - 3, '#2a180a')
    grid.rect(x + 12, y - 7, x + 15, y - 3, (px, py) => ((px + py) % 2 ? '#ff9a3a' : '#ffd27a'))
  }
  // A haze of smoke hanging over the camp, drifting in bands and thickest low down, dimming the moon behind it.
  grid.rect(0, 0, 399, 199, (x, y) => {
    const cell = grid.get(x, y)
    const drift = 0.5 + 0.5 * Math.sin(x / 23 + y / 9)
    // Thickening toward the ground, then thinning away over the grass so the haze has no edge.
    const fadeOut = y > 160 ? (199 - y) / 39 : 1
    const thickness = (0.12 + (y / 200) * 0.3) * (0.6 + drift * 0.6) * fadeOut
    return cell ? mix(cell, '#3a3440', Math.min(0.5, thickness)) : null
  })
  return grid
}

/** A steady pseudo-random number from 0 to 1 for a pixel, so a painting comes out the same every time. */
function hash(x: number, y: number): number {
  return ((((x * 73856093) ^ (y * 19349663)) >>> 0) % 1000) / 1000
}

/**
 * The army's camp at night, painted at double detail. On a festive night it has an aurora, a string of lanterns, and
 * flowers in the grass. Everything stands where it did when the camp was painted at the usual size, so the fire, the
 * lantern glows, and the sentry drawn over it still line up.
 */
function paintCamp(festive: boolean): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)

  // ── The sky: a deep gradient, a faint band of the Milky Way, hundreds of stars, and a cratered moon ──
  grid.rect(0, 0, width - 1, 175, bands([[0, '#05050f'], [40, '#08081a'], [80, '#0e0e26'], [116, '#151432'], [140, '#1c1a3a'], [158, '#25213f']]))
  grid.rect(0, 0, width - 1, 150, (x, y) => {
    const along = Math.abs(y - (12 + x * 0.32))
    if (along > 22) {
      return null
    }
    const roll = hash(x, y)
    return roll < 0.05 ? '#4a4878' : roll < 0.3 && along < 14 ? '#1e1c3e' : null
  })
  for (let index = 0; index < 340; index++) {
    const x = (index * 97 + 31) % width
    const y = (index * 53 + index * index) % 150
    const bright = index % 11 === 0
    grid.set(x, y, bright ? '#fff6dc' : index % 3 === 0 ? '#a8a4cc' : '#5a5880')
    if (bright && index % 2 === 0) {
      // The brightest stars glint in a little cross.
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        grid.set(x + dx, y + dy, '#8a86b0')
      }
    }
  }
  // ── The aurora: curtains of light hanging in folds, violet above, teal and green below, a bright seam through it ──
  for (let x = 0; festive && x < width; x++) {
    const middle = auroraMiddle(x / HIGH_DETAIL) * HIGH_DETAIL
    const fold = 0.5 + 0.5 * Math.sin(x / 5) * Math.sin(x / 13)
    const reach = Math.round(10 + fold * 14)
    for (let y = middle - reach; y <= middle + 10; y++) {
      const fade = y < middle ? (middle - y) / reach : (y - middle) / 10
      if (fade > 0.75 && (x + y) % 2 === 0) {
        continue
      }
      if (fade > 0.45 && (x * 3 + y) % 3 === 0) {
        continue
      }
      const color = Math.abs(y - middle) <= 1 ? '#7ae0b0' : y < middle - reach * 0.55 ? '#3a2a62' : y < middle ? (fold > 0.6 ? '#2e8a7a' : '#246a6a') : '#1a4a4a'
      grid.set(x, y, color)
    }
  }

  // The moon rides in front of the aurora.
  const [moonX, moonY] = [272, 80]
  grid.ellipse(moonX, moonY, 28, 28, (x, y) => ((x + y) % 2 === 0 ? '#1c1a38' : null))
  grid.ellipse(moonX, moonY, 21, 21, (x, y) => ((x + y) % 2 === 0 ? '#2a2850' : null))
  grid.ellipse(moonX, moonY, 14, 14, (x, y) => (x - moonX + (y - moonY) > 8 ? '#c8bfa8' : x - moonX + (y - moonY) > 4 ? '#dcd4c0' : '#f0eadc'))
  for (const [x, y, r] of [[266, 76, 3], [277, 85, 2.5], [270, 88, 1.5], [279, 73, 1.5]] as const) {
    grid.ellipse(x, y, r, r, (px, py) => (px + py < x + y ? '#cfc6b0' : '#bab29c'))
  }

  // ── Mountains in three layers: far snow-capped peaks, a nearer ridge, then a wall of pines ──
  const peaks: [number, number][] = [[0, 156], [44, 124], [88, 144], [140, 112], [192, 140], [248, 116], [300, 140], [356, 120], [400, 140]]
  grid.polygon([...peaks, [400, 176], [0, 176]], (x, y) => ((x * 2 + y * 3) % 13 === 0 ? '#22243e' : '#1c1e36'))
  for (const [x, y] of peaks.filter(([, y]) => y < 130)) {
    grid.polygon([[x - 10, y + 10], [x, y], [x + 10, y + 10], [x + 5, y + 8], [x, y + 11], [x - 5, y + 8]], (px, py) => ((px + py) % 2 === 0 ? '#5a5a82' : '#46466a'))
  }
  grid.polygon([[0, 166], [60, 150], [120, 160], [180, 148], [240, 158], [300, 146], [360, 156], [400, 150], [400, 178], [0, 178]], (x, y) => ((x + y) % 5 === 0 ? '#16182a' : '#121424'))
  for (const [x, y] of [[60, 148], [116, 142], [320, 146], [372, 138]] as const) {
    grid.ellipse(x, y, 4, 3, (px, py) => ((px + py) % 2 === 0 ? '#5a3a2a' : null))
    grid.rect(x, y, x + 1, y + 1, '#ffb456')
    grid.set(x, y - 1, '#ffe08a')
  }
  for (let x = -8; x < width; x += 9) {
    const tall = 20 + Math.round(hash(x, 7) * 14)
    // Each pine in three tiers of boughs, lit faintly on the moon side.
    for (let tier = 0; tier < 3; tier++) {
      const tierTop = 178 - tall + tier * (tall / 4)
      const spread = 3 + tier * 2.5
      grid.polygon([[x + 4.5 - spread, tierTop + tall / 2.6], [x + 4.5, tierTop], [x + 4.5 + spread, tierTop + tall / 2.6]], (px) => (px < x + 4 ? '#141826' : '#0c0e18'))
    }
    grid.rect(x + 4, 174, x + 5, 180, '#0a0a10')
  }

  // ── The ground: grass with blades in two shades, a rutted path running back between the tents ──
  grid.rect(0, 176, width - 1, height - 1, bands([[176, '#1c2019'], [208, '#191d16'], [248, '#161912'], [280, '#121410']]))
  for (let y = 178; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (hash(x, y) < 0.07) {
        grid.set(x, y, '#2a3424')
        grid.set(x, y - 1, '#222a1c')
      }
    }
  }
  grid.polygon([[192, 176], [208, 176], [272, 300], [168, 300]], (x, y) => (hash(x, y) < 0.12 ? '#352d22' : hash(y, x) < 0.06 ? '#1e1912' : '#2a241c'))
  for (const offset of [-14, 14]) {
    grid.line(200 + offset * 0.2, 180, 220 + offset * 1.6, 299, '#1e1a14')
  }
  for (const [x, y] of [[120, 236], [148, 280], [300, 248], [336, 272], [184, 216], [292, 292], [246, 290]] as const) {
    grid.ellipse(x, y, 3, 2, (px, py) => (py < y ? '#5a5652' : px < x ? '#46423e' : '#34302e'))
  }

  // ── The palisade: sharpened stakes lashed together with rope, the watchtower standing over it ──
  for (let x = 0; x < width; x += 8) {
    const top = 156 + Math.round(hash(x, 3) * 6)
    grid.rect(x, top, x + 5, 180, (px) => (px === x ? '#4a3826' : px >= x + 4 ? '#221a10' : '#33271a'))
    grid.polygon([[x, top], [x + 2.5, top - 5], [x + 6, top]], (px) => (px < x + 3 ? '#4a3826' : '#2a2016'))
  }
  for (const y of [166, 175]) {
    grid.rect(0, y, width - 1, y, (x) => (x % 8 < 6 ? '#6a5a40' : '#3a2e20'))
  }
  grid.rect(0, 168, width - 1, 169, '#1e170f')
  for (const x of [100, 124]) {
    grid.rect(x, 116, x + 2, 184, (px) => (px === x ? '#4a3a26' : '#2e2216'))
  }
  for (let y = 124; y < 182; y += 7) {
    grid.rect(103, y, 123, y, '#3a2c1c')
  }
  grid.line(103, 128, 123, 160, '#241a10')
  grid.line(123, 128, 103, 160, '#241a10')
  grid.rect(92, 108, 134, 116, (x, y) => (y === 108 ? '#6a5236' : x % 6 === 0 ? '#2a2016' : (x + y) % 9 === 0 ? '#4e3e28' : '#433420'))
  grid.polygon([[88, 108], [113, 90], [138, 108]], (x, y) => ((y - 90) % 4 === 0 ? '#1e160e' : x < 113 ? '#33261a' : '#241a12'))
  // The tower's lantern, glowing through the dark.
  grid.ellipse(114, 103, 13, 9, (x, y) => ((x + y) % 2 === 0 && !(grid.get(x, y) ?? '').startsWith('#ff') ? '#3e3024' : null))
  grid.rect(111, 99, 117, 107, '#2a2016')
  grid.rect(112, 100, 116, 106, '#ffcf7a')
  grid.rect(113, 101, 115, 104, '#fff0c0')

  // ── Tents: a far row inside the palisade, and big ones close by, seamed canvas lit from within ──
  outlined(grid, () => {
    const tent = (x: number, y: number, size: number, lit: boolean, canvas: string, stripe: string, someoneInside = false) => {
      grid.polygon([[x - size, y], [x, y - size], [x + size, y]], (px, py) => {
        const seam = (py - (y - size)) % 8 === 0
        const panel = Math.floor((px - x + size) / 6) % 2 === 0
        return seam ? stripe : px < x - size * 0.6 ? shade(canvas, 0.1) : px < x ? (panel ? canvas : shade(canvas, -0.06)) : shade(canvas, panel ? -0.28 : -0.34)
      })
      grid.line(x, y - size, x, y, '#1e1a12')
      // The doorway: flaps tied back, and either the dark or a warm lamplit inside.
      grid.polygon([[x - size * 0.34, y], [x, y - size * 0.58], [x + size * 0.34, y]], lit ? '#c8803a' : '#0e0c0a')
      if (lit) {
        grid.polygon([[x - size * 0.2, y], [x, y - size * 0.36], [x + size * 0.2, y]], '#ffcf7a')
        if (someoneInside) {
          grid.ellipse(x + size * 0.08, y - size * 0.22, 2, 2.5, '#5a3418')
          grid.rect(Math.round(x + size * 0.02), Math.round(y - size * 0.16), Math.round(x + size * 0.15), y - 1, '#5a3418')
        }
        grid.ellipse(x, y + 2, size * 0.7, 3, (px, py) => ((px + py) % 2 === 0 ? '#3a2e1c' : null))
      }
      grid.polygon([[x - size * 0.34, y], [x - size * 0.46, y - size * 0.2], [x - size * 0.2, y - size * 0.32]], shade(canvas, 0.18))
      grid.polygon([[x + size * 0.34, y], [x + size * 0.46, y - size * 0.2], [x + size * 0.2, y - size * 0.32]], shade(canvas, -0.4))
      // A little pennant on the ridge pole, and guy ropes out to pegs in the grass.
      grid.rect(x, y - size - 5, x, y - size, '#2a1e14')
      grid.polygon([[x + 1, y - size - 5], [x + 6, y - size - 4], [x + 1, y - size - 3]], stripe)
      for (const side of [-1, 1]) {
        const peg: [number, number] = [x + side * (size + 8), y + 3]
        grid.line(x + side * size * 0.5, y - size * 0.5, peg[0], peg[1], '#6a5e46')
        grid.rect(peg[0], peg[1] - 1, peg[0], peg[1] + 1, '#4a3a26')
      }
    }
    tent(160, 192, 18, false, '#3a5a7a', '#2a3a52')
    tent(300, 190, 20, true, '#8a3a32', '#d8c8b0', true)
    tent(236, 184, 14, true, '#5a4a30', '#3a3020')
    tent(88, 224, 36, true, '#3e5a36', '#2a3a24')
    tent(332, 228, 40, false, '#8a6a32', '#5a4420')
  })

  // ── Banners: the hero's crimson over the camp, folds in the cloth and a gold crest, a blue pennant by the far tents ──
  outlined(grid, () => {
    grid.rect(208, 128, 209, 188, '#2a1e14')
    grid.set(208, 127, '#d8b048')
    grid.polygon([[210, 132], [232, 132], [226, 140], [232, 148], [210, 148]], (x) => ((x - 210) % 6 === 5 ? '#6a1e18' : (x - 210) % 6 < 2 ? '#a8382c' : '#8a2a22'))
    grid.rect(210, 132, 232, 132, '#c84a3a')
    for (const [x, y] of [[218, 138], [219, 137], [220, 138], [219, 139], [219, 140]] as const) {
      grid.set(x, y, '#e8b33a')
    }
    grid.rect(276, 148, 277, 184, '#2a1e14')
    grid.polygon([[278, 148], [292, 152], [278, 156]], (x) => (x < 284 ? '#4a6aa0' : '#3a5a8a'))
  })

  // ── Barrels with iron hoops, a nailed crate, and a rack of spears with round shields leaning on it ──
  outlined(grid, () => {
    for (const [x, y] of [[96, 248], [112, 248], [104, 234]] as const) {
      grid.ellipse(x, y, 8, 10, (px, py) => (py === y - 5 || py === y + 5 ? '#2a2a30' : px < x - 4 ? '#7a5a34' : px < x + 3 ? '#644826' : '#4a3420'))
      grid.ellipse(x, y - 9, 6, 2, (px) => (px < x ? '#8a6a40' : '#6a4e2c'))
    }
    grid.rect(116, 224, 136, 244, (x, y) => (x === 116 || x === 136 || y === 224 || y === 244 ? '#3a2412' : y % 6 === 0 ? '#5a3a1e' : x < 120 ? '#7e5630' : '#6e4a28'))
    grid.line(118, 242, 134, 226, '#4a2e16')
    for (const [x, y] of [[118, 226], [134, 226], [118, 242], [134, 242]] as const) {
      grid.set(x, y, '#9a9aa4')
    }
    grid.rect(292, 208, 316, 210, '#3a2a1a')
    grid.rect(292, 232, 316, 234, '#3a2a1a')
    for (let x = 294; x <= 314; x += 5) {
      grid.rect(x, 190, x + 1, 236, (px) => (px === x ? '#6a5236' : '#4a3a26'))
      grid.polygon([[x - 1, 192], [x + 0.5, 184], [x + 2, 192]], (px) => (px < x + 1 ? '#d4dce8' : '#9aa4b4'))
    }
    for (const [x, color] of [[300, '#7a2a24'], [312, '#2a4a7a']] as const) {
      grid.ellipse(x, 230, 7, 8, (px, py) => (Math.hypot(px - x, py - 230) > 6 ? '#b8963a' : px < x ? shade(color, 0.15) : color))
      grid.ellipse(x, 230, 1.5, 1.5, '#d8c890')
    }
  })

  // ── Lanterns strung from the watchtower to the banner and on to the red tent, paper glowing in colour ──
  for (const [from, to] of festive ? ([[[120, 114], [208, 140]], [[208, 140], [300, 172]]] as const) : []) {
    for (let step = 0; step <= 120; step++) {
      const t = step / 120
      grid.set(Math.round(from[0] + (to[0] - from[0]) * t), Math.round(from[1] + (to[1] - from[1]) * t + 14 * Math.sin(Math.PI * t)), '#2a2016')
    }
  }
  for (const [x1, y1, color] of festive ? CAMP_LANTERNS : []) {
    const [x, y] = [x1 * HIGH_DETAIL, y1 * HIGH_DETAIL]
    grid.ellipse(x + 1.5, y + 2.5, 5, 5, (px, py) => ((px + py) % 2 === 0 && !grid.get(px, py)?.startsWith(color.slice(0, 3)) ? mix(grid.get(px, py) ?? '#101020', color, 0.35) : null))
    grid.rect(x + 1, y - 1, x + 2, y, '#2a2016')
    grid.rect(x, y + 1, x + 3, y + 4, color)
    grid.rect(x + 1, y + 2, x + 2, y + 3, mix(color, '#ffffff', 0.5))
    grid.rect(x, y + 5, x + 3, y + 5, '#2a2016')
  }
  // Wildflowers: a stem and a little head of petals.
  for (const [x1, y1, color] of festive ? ([[52, 132, '#c88aff'], [70, 128, '#ffd84a'], [148, 130, '#ff8aa8'], [158, 138, '#c88aff'], [78, 146, '#ffd84a'], [140, 140, '#8ad8ff'], [64, 142, '#ff8aa8'], [176, 124, '#ffd84a'], [36, 126, '#8ad8ff']] as const) : []) {
    const [x, y] = [x1 * HIGH_DETAIL, y1 * HIGH_DETAIL]
    grid.rect(x, y + 1, x, y + 4, '#2a4a22')
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      grid.set(x + dx, y + dy, color)
    }
    grid.set(x, y, '#fff4c8')
  }

  // ── The firepit: a ring of stones, crossed logs, a cooking pot on a tripod, and log benches either side ──
  const [fireX, fireY] = [CAMPFIRE[0] * HIGH_DETAIL, CAMPFIRE[1] * HIGH_DETAIL]
  outlined(grid, () => {
    for (let index = 0; index < 14; index++) {
      const angle = (index / 14) * Math.PI * 2
      const [sx, sy] = [fireX + Math.cos(angle) * 22, fireY + 10 + Math.sin(angle) * 7]
      if (sy < fireY + 6) {
        continue
      }
      grid.ellipse(sx, sy, 3.5, 2.5, (px, py) => (py < sy ? '#6a6466' : px < sx ? '#504a4c' : '#3a3638'))
    }
    grid.line(fireX - 16, fireY + 10, fireX + 16, fireY + 2, '#3a2412')
    grid.line(fireX - 16, fireY + 11, fireX + 16, fireY + 3, '#5a3418')
    grid.line(fireX - 16, fireY + 2, fireX + 16, fireY + 10, '#4a2e16')
    grid.line(fireX - 16, fireY + 3, fireX + 16, fireY + 11, '#6a4020')
    for (const side of [-1, 1]) {
      grid.line(fireX + side * 14, fireY - 30, fireX, fireY - 46, '#3a2a1a')
    }
    grid.ellipse(fireX, fireY - 30, 7, 5, (x, y) => (y < fireY - 32 ? null : x < fireX - 3 ? '#5a5a62' : '#2e2e34'))
    grid.rect(fireX - 7, fireY - 33, fireX + 7, fireY - 33, '#6a6a72')
    grid.line(fireX - 5, fireY - 38, fireX + 5, fireY - 38, '#3a3a40')
    for (const [x0, x1, y] of [[180, 206, 270], [286, 314, 268]] as const) {
      grid.rect(x0, y - 4, x1, y, (px, py) => (py === y - 4 ? '#7a5634' : px % 7 === 0 ? '#3a2412' : '#5a3a1e'))
      grid.ellipse(x0, y - 2, 2, 2.5, '#9a7a50')
    }
    // Firewood stacked by the pit.
    for (const [x, y] of [[156, 276], [162, 276], [159, 272]] as const) {
      grid.rect(x, y, x + 10, y + 3, '#5a3a1e')
      grid.ellipse(x, y + 1.5, 1.5, 1.5, '#9a7a50')
    }
  })
  // Firelight warming the ground and everything near the pit, strongest close in.
  for (const [rx, ry, warmth] of [[88, 32, 0.1], [60, 22, 0.16], [36, 13, 0.24], [20, 8, 0.32]] as const) {
    grid.ellipse(fireX, fireY + 2, rx, ry, (x, y) => {
      const cell = grid.get(x, y)
      return cell && (x + y) % 2 === 0 ? mix(cell, '#ff9a4a', warmth) : null
    })
  }

  // ── Tall grass right in front of the camera, framing the edges ──
  for (let x = 60; x < width - 60; x += 3) {
    if (x > 128 && x < 280) {
      continue
    }
    const tall = 12 + Math.round(hash(x, 1) * 16)
    const lean = Math.round(hash(x, 2) * 6) - 3
    grid.line(x, height - 1, x + lean, height - 1 - tall, x % 2 ? '#0a0c08' : '#10140c')
    grid.set(x + lean, height - 1 - tall, '#1e2616')
  }
  return grid
}

/** A blend of two colours, `amount` of the way from `from` toward `to`. */
function mix(from: string, to: string, amount: number): string {
  const channels = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))
  const [a, b] = [channels(from), channels(to)]
  return `#${a.map((value, index) => Math.round(value + (b[index] - value) * amount).toString(16).padStart(2, '0')).join('')}`
}

/** The middle row of the camp's aurora at column `x`, low enough to show inside the zoomed-in stage. */
export function auroraMiddle(x: number): number {
  return Math.round(40 + 5 * Math.sin(x / 17) + 3 * Math.sin(x / 7))
}

/** The coloured lanterns strung across the camp: where each hangs, and its colour, so they can glow over the scene. */
export const CAMP_LANTERNS: readonly (readonly [number, number, string])[] = [
  [68, 63, '#ffcf5a'],
  [77, 67, '#ff6a5a'],
  [86, 70, '#5ae0d0'],
  [95, 71, '#c88aff'],
  [114, 79, '#ffcf5a'],
  [124, 83, '#ff6a5a'],
  [134, 86, '#5ae0d0'],
  [143, 87, '#c88aff'],
]

/** Where the camp's other lights hang: the watchtower's lantern, and the doorways of the lit tents. */
export const CAMP_LIGHTS: readonly Point[] = [[57, 51], [150, 92], [118, 90], [44, 109]]

/** Where the campfire burns, for the flames and sparks drawn over the camp. */
export const CAMPFIRE: Point = [122, 127]

// ── A dungeon beneath a keep: a barred cell, chains, and wet flagstones ─────

/** Where the everlasting lamps burn in the tunnel walls, for the steady flames drawn over them. */
export const DUNGEON_LAMPS: readonly Point[] = [[64, 58], [136, 58], [100, 62], [46, 70], [34, 74]]

export function paintDungeon(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  const FLOOR = 212
  const LAMPLIGHT: PropLight = { top: '#ffd890', side: '#e8a058' }
  // ── Walls of enormous old blocks, older than the town, cracked and carved with signs nobody can read ──
  fineMasonry(grid, 0, 0, width - 1, FLOOR, '#3e3c48', 30, 17)
  grid.rect(0, 0, width - 1, FLOOR, (x, y) => {
    // The vault overhead sinks into darkness.
    const dark = Math.max(0, 1 - y / 70)
    return dark > bayer(x, y) ? mix(grid.get(x, y) ?? '#3e3c48', '#0c0b12', 0.8) : null
  })
  for (const [x, y] of [[40, 160], [176, 64], [300, 70], [350, 176], [214, 82]] as const) {
    // Worn carvings: a ring, a line through it, a few strokes.
    grid.ellipse(x, y, 5, 5, (px, py) => (Math.abs(Math.hypot(px - x, py - y) - 4) < 0.7 ? '#2a2834' : null))
    grid.line(x - 6, y + 6, x + 6, y - 6, '#2a2834')
    grid.line(x + 8, y - 2, x + 8, y + 5, '#2a2834')
  }

  // ── The cell, in the middle arch: black inside but for its own lamp, straw, and days scratched on the wall ──
  grid.ellipse(200, 108, 52, 34, (_x, y) => (y > 108 ? null : '#0e0c14'))
  grid.rect(148, 108, 252, FLOOR, '#0e0c14')
  fineMasonry(grid, 156, 110, 244, FLOOR - 1, '#24222c', 18, 10)
  for (let group = 0; group < 6; group++) {
    // Tally marks: someone counting their days in here, in fives.
    const left = 164 + group * 12
    for (let mark = 0; mark < 4; mark++) {
      grid.rect(left + mark * 2, 140, left + mark * 2, 152, '#8a8694')
    }
    grid.line(left - 1, 150, left + 8, 142, '#a8a4b0')
  }
  grid.ellipse(200, 204, 34, 8, (x, y) => (hash(x, y) < 0.5 ? '#8a7a42' : '#6a5a2e'))
  grid.rect(220, 194, 244, 206, (_x, y) => (y === 194 ? '#7a6a5a' : '#4a4038'))
  grid.ellipse(228, 194, 7, 3, '#c8bca0')
  for (let x = 152; x <= 248; x += 8) {
    grid.rect(x, Math.round(108 - Math.sqrt(Math.max(0, 1 - ((x - 200) / 52) ** 2)) * 32), x + 2, FLOOR, (px) => (px === x ? '#8a8894' : px === x + 1 ? '#5a5864' : '#3a3844'))
  }
  grid.rect(148, 132, 252, 134, (x) => (x % 2 ? '#5a5864' : '#7a7884'))
  grid.rect(224, 152, 234, 166, (x, y) => (x === 224 || x === 234 || y === 152 || y === 166 ? '#5a4a3a' : '#8a6a2a'))
  grid.ellipse(229, 159, 2, 2, '#2a1a10')

  // ── Pillars between the arches, each with a lamp burning in a niche that has never needed filling ──
  for (const x of [130, 270]) {
    grid.rect(x - 8, 10, x + 8, FLOOR, (px, py) => ((py % 28) === 27 ? '#1e1c26' : px < x - 3 ? '#5a5864' : px > x + 4 ? '#2a2834' : '#44424e'))
    grid.ellipse(x, 110, 6, 8, (_px, py) => (py > 112 ? null : '#14121a'))
    grid.rect(x - 6, 110, x + 6, 124, '#14121a')
  }

  // ── The left arch: a tunnel running off into the dark, its lamps smaller and smaller as it goes ──
  grid.ellipse(60, 112, 58, 40, (_x, y) => (y > 112 ? null : '#14131c'))
  grid.rect(2, 112, 118, FLOOR, '#14131c')
  for (let ring = 0; ring < 4; ring++) {
    // Each arch of the tunnel a little smaller and darker than the last.
    const [cx, rx, ry, top] = [70 + ring * 6, 44 - ring * 10, 30 - ring * 7, 116 + ring * 10]
    grid.ellipse(cx, top, rx, ry, (px, py) => (Math.abs(Math.hypot((px - cx) / rx, (py - top) / ry) - 1) < 0.08 && py < top ? mix('#3e3c48', '#0c0b12', ring * 0.25) : null))
    grid.rect(cx - rx, top, cx - rx + 1, FLOOR - ring * 6, mix('#3e3c48', '#0c0b12', ring * 0.25))
    grid.rect(cx + rx - 1, top, cx + rx, FLOOR - ring * 6, mix('#3e3c48', '#0c0b12', ring * 0.25))
  }
  grid.polygon([[2, FLOOR], [118, FLOOR], [98, 176], [76, 176]], (_x, y) => mix('#2a2834', '#14131c', (FLOOR - y) / 40))

  // ── The right arch: the Lamplighters' stores, barrel after barrel of everlasting oil, crates of wicks ──
  grid.ellipse(340, 112, 58, 40, (_x, y) => (y > 112 ? null : '#16151e'))
  grid.rect(282, 112, 398, FLOOR, '#16151e')
  for (const [x, y, r] of [[300, 196, 12], [326, 196, 12], [352, 196, 12], [313, 172, 12], [339, 172, 12], [378, 198, 10]] as const) {
    prop(grid, (layer) => {
      layer.ellipse(x, y, r, r + 2, (px, py) => {
        if (Math.abs(py - y + r * 0.5) < 1 || Math.abs(py - y - r * 0.5) < 1) {
          return '#3a3a40'
        }
        return (px - x + 30) % 5 === 0 ? '#3a2412' : px < x - 4 ? '#8a5a32' : px > x + 5 ? '#4e3220' : '#6a4426'
      })
      layer.ellipse(x, y - r - 1, r * 0.6, 2, '#5a3a20')
    }, LAMPLIGHT)
  }
  for (const [x, y] of [[372, 168], [290, 150]] as const) {
    prop(grid, (layer) => {
      layer.rect(x - 12, y - 10, x + 12, y + 8, (px, py) => ((py - y + 10) % 6 === 5 ? '#4a2e16' : px < x - 8 ? '#8a6038' : '#6e4a28'))
      for (let wick = 0; wick < 5; wick++) {
        layer.rect(x - 9 + wick * 4, y - 14, x - 8 + wick * 4, y - 10, '#f0e8d0')
      }
    }, LAMPLIGHT)
  }
  // Oil leaking from a barrel, a puddle with a rainbow sheen.
  grid.ellipse(318, 214, 22, 4, (x, y) => (hash(x, y) < 0.3 ? ['#8a6aa8', '#5aa8a0', '#c8a060'][Math.floor(hash(y, x) * 3)] : '#1a1820'))

  // ── Wet flagstones gleaming with lamplight, straw scattered, a few old bones ──
  grid.rect(0, FLOOR, width - 1, height - 1, (x, y) => {
    const row = Math.floor((y - FLOOR) / 16)
    const slab = 30 + row * 6
    const across = (x + row * 13) % slab
    if ((y - FLOOR) % 16 === 15 || across === 0) {
      return '#0e0d14'
    }
    return hash(x, y) < 0.05 ? '#3a3844' : mix('#2c2b34', '#1e1d24', (y - FLOOR) / 88)
  })
  for (const [x, y] of [[130, 226], [270, 226], [200, 236]] as const) {
    // Lamplight lying on the wet stone below each lamp.
    grid.ellipse(x, y, 26, 6, (px, py) => {
      const cell = grid.get(px, py)
      const glow = 1 - Math.hypot((px - x) / 26, (py - y) / 6)
      return cell && glow * 0.9 > bayer(px, py) ? mix(cell, '#c8783a', glow * 0.45) : null
    })
  }
  for (const [x, y] of [[112, 276], [296, 292]] as const) {
    grid.ellipse(x, y, 16, 3, (px, py) => ((px + py) % 3 === 0 ? '#5ad0c0' : '#1e5a5a'))
  }
  for (let x = 156; x < 248; x += 3) {
    grid.line(x, 222 + ((x * 7) % 9), x + ((x * 5) % 5) - 2, 216 + ((x * 3) % 7), x % 4 ? '#7a6a3a' : '#5a4a26')
  }
  grid.line(84, 268, 108, 262, '#c8bca0')
  grid.line(84, 269, 108, 263, '#8a8070')

  // ── Lamps set into the walls: small iron cages round a steady flame (the flames are drawn over the scene) ──
  for (const [ux, uy] of DUNGEON_LAMPS) {
    const [x, y] = [ux * HIGH_DETAIL, uy * HIGH_DETAIL]
    const size = uy > 64 ? 0.6 : 1
    prop(grid, (layer) => {
      layer.rect(Math.round(x - 4 * size), y, Math.round(x + 4 * size), Math.round(y + 3 * size), '#4a4048')
      layer.rect(Math.round(x - 3 * size), Math.round(y - 12 * size), Math.round(x - 3 * size), y, '#4a4048')
      layer.rect(Math.round(x + 3 * size), Math.round(y - 12 * size), Math.round(x + 3 * size), y, '#4a4048')
      layer.rect(Math.round(x - 4 * size), Math.round(y - 13 * size), Math.round(x + 4 * size), Math.round(y - 12 * size), '#4a4048')
    }, LAMPLIGHT)
  }

  // ── Glowing green moss creeping up the cracks, and cobwebs in the vault ──
  for (const [x, y, length] of [[22, 200, 30], [376, 196, 26], [126, 150, 18], [274, 154, 20]] as const) {
    for (let step = 0; step < length; step++) {
      grid.set(x + ((step * 5) % 3) - 1, y - step, step % 3 ? '#3a8a4a' : '#6ae07a')
    }
  }
  for (const [x, flip] of [[140, 1], [260, -1]] as const) {
    for (let step = 0; step < 18; step++) {
      grid.set(x + step * flip, 14 + step, '#6a6874')
      grid.set(x + step * flip, 14, '#4a4854')
      grid.set(x, 14 + step, '#4a4854')
    }
  }
  return grid
}

/** Where water falls from the dungeon's vault. */
export const DUNGEON_DRIPS: readonly Point[] = [[52, 44], [160, 42], [176, 46]]

// ── An elven forest at dusk: silver trees, a white bridge, and glowing things ─

/** Where the elven lanterns hang from the boughs, and the glowing mushrooms grow, for the glows drawn over them. */
export const ELF_LANTERNS: readonly Point[] = [[62, 52], [138, 48], [82, 38], [118, 36]]
export const ELF_MUSHROOMS: readonly Point[] = [[66, 124], [138, 130], [152, 122], [56, 138], [124, 140]]

/** A curl, like the end of a fern or a storybook branch: a line winding inward in a spiral, thinning as it goes. */
function spiral(layer: PixelGrid, cx: number, cy: number, radius: number, turns: number, clockwise: boolean, color: string): void {
  const steps = Math.ceil(radius * turns * 8)
  for (let step = 0; step <= steps; step++) {
    const t = step / steps
    const angle = (clockwise ? 1 : -1) * t * turns * Math.PI * 2
    const r = radius * (1 - t * 0.85)
    const [x, y] = [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]
    layer.set(Math.round(x), Math.round(y), color)
    if (t < 0.5) {
      layer.set(Math.round(x), Math.round(y) + 1, color)
    }
  }
}

export function paintElvenForest(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  const MOONLIT: PropLight = { top: '#e8fff4', side: '#bff4e4' }
  // ── A dusk sky, indigo above, cooling to pale green through the trees; the moon rising over the glade ──
  grid.rect(0, 0, width - 1, 200, smoothBands([[0, '#22205a'], [50, '#3e3480'], [100, '#6a5a9a'], [140, '#a87aa8'], [170, '#8ab0b0'], [200, '#9ad0b8']]))
  grid.ellipse(200, 64, 54, 54, (x, y) => {
    const fade = 1 - Math.hypot(x - 200, y - 64) / 54
    return fade * 0.8 > bayer(x, y) ? mix(grid.get(x, y) ?? '#2a2a6a', '#9ad8c8', fade * 0.45) : null
  })
  grid.ellipse(200, 64, 28, 28, (x, y) => {
    // The moon's face: pale, with soft grey seas.
    const sea = Math.hypot(x - 192, y - 58) < 8 || Math.hypot(x - 210, y - 72) < 6
    return sea ? '#c8e4d0' : x - 200 + y - 64 > 26 ? '#d8eee0' : '#f4fdf0'
  })

  // ── A faint moonbow arching over the glade, pastel and dithered so it's barely there ──
  for (const [index, color] of ['#f4a0b8', '#f8c890', '#f8f0a0', '#a8f0c0', '#a0c8f8', '#c8a8f0'].entries()) {
    const radius = 150 - index * 3
    grid.rect(40, 40, 360, 200, (x, y) => {
      const distance = Math.hypot(x - 200, y - 210)
      return Math.abs(distance - radius) < 1.5 && bayer(x, y) < 0.45 ? mix(grid.get(x, y) ?? '#6a5a9a', color, 0.45) : null
    })
  }

  // ── Rows of far-off trunks melting into the mist, paler and greener the farther they stand ──
  for (const [index, [step, tint, wide]] of ([[23, '#4a8a88', 3], [17, '#346a70', 4], [29, '#22505a', 6]] as const).entries()) {
    for (let x = (index * 11) % step; x < width; x += step) {
      const w = wide + ((x * 3) % 3)
      grid.rect(x, 30 + index * 10, x + w, 200, (px) => (px === x ? mix(tint, '#bff4e4', 0.2) : tint))
    }
    // Mist lying between each row of trees.
    grid.rect(0, 160 + index * 10, width - 1, 200, (x, y) => (bayer(x, y) < 0.35 ? mix(grid.get(x, y) ?? tint, '#9ad8c0', 0.35) : null))
  }

  // ── Moss and ferns, and a stream of still, silver water ──
  grid.rect(0, 192, width - 1, height - 1, (x, y) => {
    const base = y < 232 ? '#2e6a50' : y < 272 ? '#1e5040' : '#143a30'
    const tuft = hash(Math.floor(x / 2), Math.floor(y / 2))
    // Lilac and pink tufts through the moss, for a softer, storybook palette.
    return tuft < 0.05 ? '#3e8a60' : tuft < 0.07 ? '#a888c8' : tuft < 0.08 ? '#e8a0c0' : tuft > 0.95 ? '#102e26' : base
  })
  grid.polygon([[140, 192], [260, 192], [244, 216], [156, 216]], (x, y) => {
    // The stream holds the moon and the sky.
    const ripple = Math.sin(y * 1.5 + x / 9)
    return Math.abs(x - 200) < 10 && ripple > 0 ? '#e8f4e8' : ripple > 0.8 ? '#a8d8d0' : '#7ab8b0'
  })
  for (const [x, y] of [[168, 208], [192, 212], [216, 206], [236, 212]] as const) {
    grid.ellipse(x, y, 6, 3, (px, py) => (py < y - 1 ? '#e8f0e4' : px < x ? '#c8d0c4' : '#9aa49a'))
  }
  for (const [x, y, flip] of [[96, 236, 1], [300, 244, -1], [120, 272, 1], [276, 280, -1], [160, 252, 1]] as const) {
    // A fern: a curving stem with fronds down each side.
    for (let step = 0; step < 14; step++) {
      const [fx, fy] = [x + flip * step * 1.4, y - step * 1.6 + (step * step) / 14]
      grid.set(Math.round(fx), Math.round(fy), '#3a8a5a')
      grid.line(fx, fy, fx + flip * 3, fy + 2, step % 2 ? '#4aa06a' : '#2e7a4e')
      grid.line(fx, fy, fx - flip * 1, fy + 3, '#2e7a4e')
    }
  }

  // ── A white elven bridge curving across the glade: carved balustrade, gold trim, banners hanging from its posts ──
  prop(grid, (layer) => {
    layer.polygon([[92, 184], [128, 152], [200, 136], [272, 152], [308, 184], [284, 184], [256, 164], [200, 152], [144, 164], [116, 184]], (x, y) => (y < 156 ? '#fbf8ee' : x > 250 || x < 150 ? '#c8d0c4' : '#e4e8dc'))
    layer.polygon([[128, 152], [200, 136], [272, 152], [272, 154], [200, 139], [128, 154]], '#e4c060')
    for (const x of [132, 166, 200, 234, 268]) {
      const top = 136 + Math.abs(x - 200) * 0.25
      layer.rect(x, top - 22, x + 2, top, (px) => (px === x ? '#fbf8ee' : '#c8ccc0'))
      layer.ellipse(x + 1, top - 23, 2.5, 2.5, '#e4c060')
    }
    layer.polygon([[132, 124], [166, 114], [200, 110], [234, 114], [268, 124], [268, 128], [200, 116], [132, 128]], (x) => (x < 200 ? '#ecebe0' : '#d8d4c4'))
    for (const x of [132, 268]) {
      layer.rect(x - 4, 116, x + 6, 140, (px, py) => (py === 116 || px === x || px === x + 1 ? '#e4c060' : (px + py) % 7 === 0 ? '#146a5e' : '#1e8a7a'))
      layer.polygon([[x - 4, 140], [x + 1, 146], [x + 6, 140]], '#1e8a7a')
      // A gold leaf sewn on each banner.
      layer.polygon([[x + 1, 124], [x + 3, 128], [x + 1, 132], [x - 1, 128]], '#e4c060')
    }
    // Curled scroll ends where the bridge meets the ground, like the ends of a storybook bridge.
    spiral(layer, 98, 178, 9, 1.6, false, '#fbf8ee')
    spiral(layer, 302, 178, 9, 1.6, true, '#fbf8ee')
    spiral(layer, 132, 110, 5, 1.4, false, '#e4c060')
    spiral(layer, 268, 110, 5, 1.4, true, '#e4c060')
  }, MOONLIT)

  // ── A white stag watching from the far bank, faintly glowing ──
  prop(grid, (layer) => {
    layer.ellipse(250, 176, 9, 4, (x) => (x < 248 ? '#ffffff' : '#e4f0e4'))
    layer.polygon([[256, 174], [260, 164], [264, 166], [262, 176]], '#f4fcf4')
    layer.polygon([[260, 162], [268, 164], [267, 167], [261, 166]], '#e4f0e4')
    for (const [x, lean] of [[243, -1], [246, 1], [254, -1], [257, 1]] as const) {
      layer.line(x, 179, x + lean, 190, '#d8e8d8')
    }
    for (const side of [-1, 1]) {
      layer.line(262, 162, 262 + side * 6, 150, '#e4c060')
      layer.line(262 + side * 3, 156, 262 + side * 8, 154, '#e4c060')
      layer.line(262 + side * 5, 152, 262 + side * 5, 146, '#e4c060')
    }
  }, MOONLIT)

  // ── Two ancient silver trees framing the glade, roots gripping the moss, boughs meeting overhead ──
  for (const [left, right, flare] of [[84, 114, -1], [286, 316, 1]] as const) {
    prop(grid, (layer) => {
      layer.polygon([[left - flare * 3, 0], [right + flare * 3, 0], [right, 200], [right + 12, 236], [left - 12, 236], [left, 200]], (x, y) => {
        // Silver-grey bark: ridges running up it, dark lenticels across it, lit only on the side facing the glade.
        const toward = flare < 0 ? (x - left) / (right - left) : 1 - (x - left) / (right - left)
        if (hash(Math.floor(x / 4), Math.floor(y / 2)) < 0.05) {
          return '#4a5660'
        }
        const tone = toward > 0.75 ? '#d4dee0' : toward > 0.5 ? '#a8b6bc' : toward > 0.25 ? '#7a8a94' : '#5a6a74'
        return (x * 3 + Math.floor(y / 9)) % 13 === 0 ? shade(tone, -0.15) : tone
      })
      // A knot or two in the bark.
      for (const ky of [80, 150]) {
        layer.ellipse((left + right) / 2 + flare * 4, ky, 3, 5, (_x, y) => (y < ky ? '#5a6a74' : '#3a464e'))
      }
      // Roots spreading over the moss.
      for (const dx of [-14, 0, 14]) {
        layer.line((left + right) / 2 + dx, 228, (left + right) / 2 + dx * 2.2, 244, '#9aaab2')
        layer.line((left + right) / 2 + dx, 229, (left + right) / 2 + dx * 2.2, 245, '#6a7a84')
      }
    }, MOONLIT)
  }
  for (const [x0, y0, x1, y1] of [[112, 60, 168, 18], [288, 52, 232, 14], [112, 112, 156, 80], [288, 100, 248, 72]] as const) {
    for (let thick = 0; thick < 5; thick++) {
      grid.line(x0, y0 + thick, x1, y1 + thick, thick < 2 ? '#d8e4e4' : '#a4b4bc')
    }
    // Each bough curls up at its tip into a spiral.
    spiral(grid, x1 + (x1 < 200 ? 6 : -6), y1 - 2, 8, 1.5, x1 < 200, '#d8e4e4')
  }

  // ── A canopy of gold and teal leaves, thinning over the moon so the glade stays open ──
  for (let index = 0; index < 260; index++) {
    const x = (index * 41) % width
    const depth = 16 + (Math.abs(x - 200) / 200) * 80
    const y = (index * 17) % depth
    // Leaves in soft round clumps, each lit along its top, in teal, gold, and now and then pastel pink.
    const r = 7 + (index % 4)
    grid.ellipse(x, y, r, r * 0.85, (px, py) => {
      const tone = index % 11 === 0 ? '#e8a8c8' : index % 7 === 0 ? '#e4c060' : index % 3 === 0 ? '#14665e' : index % 2 ? '#1e7a70' : '#2a9a84'
      return Math.hypot(px - x, (py - y) / 0.85) > r - 1.5 && py < y ? mix(tone, '#e8fff4', 0.35) : tone
    })
  }

  // ── A single strand of tiny lights drooping across the glade: a fine silver thread, pale gold points of light ──
  for (let step = 0; step <= 90; step++) {
    const t = step / 90
    const [x, y] = [Math.round(116 + 168 * t), Math.round(96 + Math.sin(t * Math.PI) * 26 - t * 4)]
    if (step % 2 === 0) {
      grid.set(x, y, mix(grid.get(x, y) ?? '#3e3480', '#d8e4e4', 0.35))
    }
    if (step % 9 === 4) {
      grid.ellipse(x, y + 1, 2.5, 2.5, (px, py) => (bayer(px, py) < 0.4 ? mix(grid.get(px, py) ?? '#3e3480', '#fff4c8', 0.35) : null))
      grid.set(x, y + 1, '#fff8dc')
    }
  }

  // ── Hidden little homes: round doors and lit windows in the tree roots, a tiny ladder, a mushroom cottage ──
  for (const [x, flip] of [[99, -1], [301, 1]] as const) {
    prop(grid, (layer) => {
      layer.ellipse(x, 224, 6, 8, (_px, py) => (py > 224 ? null : '#8a5a3a'))
      layer.rect(x - 6, 224, x + 6, 232, (px) => (px % 3 === 0 ? '#6a4228' : '#8a5a3a'))
      layer.set(x + 3, 226, '#e4c060')
      layer.ellipse(x + flip * 10, 210, 3, 3, (px, py) => (px === x + flip * 10 || py === 210 ? '#5a3a28' : '#ffd890'))
      layer.rect(x - 7, 233, x + 7, 234, '#a8a090')
    }, MOONLIT)
  }
  prop(grid, (layer) => {
    // A tiny ladder up the left tree to a little round window.
    for (const side of [118, 124]) {
      layer.rect(side, 170, side, 214, '#8a6a42')
    }
    for (let y = 172; y < 214; y += 6) {
      layer.rect(118, y, 124, y, '#a88a5a')
    }
  }, MOONLIT)
  prop(grid, (layer) => {
    // A mushroom cottage: a fat pastel-pink cap with pale spots, a round door, a lit window, a crooked chimney.
    layer.rect(138, 238, 162, 262, (x, y) => ((x + y) % 7 === 0 ? '#d8ccb0' : x < 146 ? '#f4ecd8' : '#e0d4b8'))
    layer.ellipse(150, 238, 24, 16, (x, y) => (y > 238 ? null : x < 140 ? '#f8b8d0' : x > 162 ? '#c87898' : '#e898b8'))
    for (const [x, y, r] of [[140, 232, 3], [152, 226, 4], [162, 234, 2.5], [146, 236, 2]] as const) {
      layer.ellipse(x, y, r, r * 0.8, '#fff4f8')
    }
    layer.ellipse(150, 256, 5, 6, (_x, y) => (y > 256 ? null : '#7a4a2a'))
    layer.rect(145, 256, 155, 262, '#7a4a2a')
    layer.set(153, 257, '#e4c060')
    layer.rect(156, 244, 160, 248, (x, y) => (x === 158 || y === 246 ? '#5a3a28' : '#ffd890'))
    layer.rect(158, 216, 162, 228, '#8a8478')
    layer.rect(157, 214, 163, 216, '#6a665c')
  }, MOONLIT)

  // ── Giant flowers: glowing blooms in the foreground and bell-flowers hanging from the boughs ──
  for (const [x, y, petal, color] of [[104, 262, 9, '#f8a8d0'], [300, 268, 10, '#c8a8f8'], [250, 286, 7, '#a8e8f8']] as const) {
    prop(grid, (layer) => {
      layer.line(x, y, x - 2, y + 30, '#3a8a5a')
      layer.ellipse(x - 5, y + 18, 5, 2, '#4aa06a')
      for (let index = 0; index < 6; index++) {
        const angle = (index / 6) * Math.PI * 2
        layer.ellipse(x + Math.cos(angle) * petal * 0.7, y + Math.sin(angle) * petal * 0.5, petal * 0.55, petal * 0.4, (_px, py) => (py < y ? mix(color, '#ffffff', 0.3) : color))
      }
      layer.ellipse(x, y, petal * 0.35, petal * 0.3, '#fff0a0')
    }, MOONLIT)
  }
  for (const [x, y] of [[140, 76], [176, 50], [258, 40], [262, 90]] as const) {
    prop(grid, (layer) => {
      layer.line(x, y - 8, x, y, '#4aa06a')
      layer.polygon([[x - 4, y], [x + 4, y], [x + 5, y + 8], [x + 2, y + 6], [x, y + 9], [x - 2, y + 6], [x - 5, y + 8]], (px) => (px < x ? '#f0d0ff' : '#c8a0e8'))
    }, MOONLIT)
  }

  // ── Elven lanterns hanging from the boughs on fine chains ──
  for (const [ux, uy] of ELF_LANTERNS) {
    const [x, y] = [ux * HIGH_DETAIL, uy * HIGH_DETAIL - 18]
    prop(grid, (layer) => {
      layer.line(x, y - 22, x, y, '#d8e4e4')
      layer.polygon([[x - 5, y + 2], [x, y - 2], [x + 5, y + 2]], '#e4c060')
      layer.polygon([[x - 5, y + 2], [x + 5, y + 2], [x + 4, y + 14], [x, y + 18], [x - 4, y + 14]], (px, py) => (px === x ? '#e4c060' : py < y + 6 ? '#f4fff4' : '#bff4e4'))
    }, MOONLIT)
  }

  // ── Glowing blue mushrooms and pink and blue flowers in the moss ──
  for (const [index, [ux, uy]] of ELF_MUSHROOMS.entries()) {
    const [x, y, size] = [ux * HIGH_DETAIL, uy * HIGH_DETAIL, 5 + (index % 3) * 2]
    grid.rect(x - 1, y, x + 1, y + size + 2, '#d4f4f0')
    grid.ellipse(x, y, size, size * 0.65, (_px, py) => (py > y ? null : py < y - size * 0.3 ? '#a8f4ff' : '#5ae4f0'))
    grid.set(x - 2, y - 2, '#e4fcff')
  }
  for (const [x, y, color] of [[120, 232, '#ff8ac8'], [140, 252, '#8ad8ff'], [92, 264, '#ff8ac8'], [280, 240, '#c88aff'], [312, 232, '#8ad8ff'], [240, 268, '#ff8ac8'], [176, 280, '#ffd84a'], [292, 284, '#ff8ac8']] as const) {
    grid.rect(x - 2, y, x + 2, y, color)
    grid.rect(x, y - 2, x, y + 2, color)
    grid.set(x, y, '#fff4c0')
    grid.line(x, y + 3, x, y + 6, '#2a6a3a')
  }
  return grid
}

// ── A black fortress on a volcano, wrapped in a river of lava ────────────────

export function paintVolcanoFortress(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  const LAVALIGHT: PropLight = { top: '#d8988a', side: '#ff9a4a' }
  // ── A sky the colour of a forge: black at the top, smouldering red toward the mountain, ash clouds hanging low ──
  grid.rect(0, 0, width - 1, 196, bands([[0, '#0e080e'], [24, '#160a12'], [48, '#2a0e14'], [76, '#44120f'], [104, '#6a1a10'], [130, '#a42c10'], [156, '#c8420f'], [176, '#e25a14']]))
  for (let index = 0; index < 40; index++) {
    const [x, y] = [(index * 47 * 2) % width, (index * 11 * 2) % 56]
    grid.ellipse(x, y, 18, 6, (px, py) => (hash(px, py) < 0.8 ? (py < y ? '#2a141a' : index % 2 ? '#1e1016' : '#140a10') : null))
  }

  // ── The volcano: ridged rock, its crater brimming, fire spilling down the slope in braided streams ──
  grid.polygon([[36, 184], [156, 36], [244, 36], [364, 184]], (x, y) => {
    const ridge = Math.sin(x / 9 + y / 30) > 0.85
    const lit = x < 200
    return ridge ? (lit ? '#5a3a34' : '#3a2428') : hash(x, y) < 0.05 ? '#5a3a34' : lit ? '#46302e' : '#301e22'
  })
  grid.ellipse(200, 36, 44, 8, (_x, y) => (y < 35 ? '#ffd27a' : '#f07a1e'))
  grid.ellipse(200, 36, 30, 5, (x, y) => (hash(x, y) < 0.3 ? '#fff8dc' : '#fff1c4'))
  for (const [points, wide] of [[[[180, 40], [168, 80], [184, 112], [156, 152]], 4], [[[220, 40], [236, 76], [216, 112], [248, 156]], 4], [[[200, 42], [202, 88]], 2]] as const) {
    for (let index = 0; index + 1 < points.length; index++) {
      const [x0, y0] = points[index]
      const [x1, y1] = points[index + 1]
      for (let offset = 0; offset <= wide; offset++) {
        grid.line(x0 + offset, y0, x1 + offset, y1, offset === 0 || offset === wide ? '#c8420f' : offset === Math.floor(wide / 2) ? '#fff1c4' : '#ffb03a')
      }
    }
  }
  // A plume of ash boiling up out of the crater, lit red from below.
  for (const [x, y, size] of [[200, 24, 22], [180, 10, 26], [224, 6, 24], [204, -4, 30]] as const) {
    grid.ellipse(x, y, size, size * 0.6, (px, py) => (py > y + size * 0.3 ? '#5a2a2a' : px < x ? '#3a2a30' : '#241820'))
  }

  // ── The fortress: black basalt walls and towers, spiked battlements, windows burning with furnace light ──
  const basalt = (x: number, y: number) => {
    const course = Math.floor(y / 8)
    if (y % 8 === 7 || (x + course * 5) % 14 === 0) {
      return '#0a0810'
    }
    return hash(x, y) < 0.06 ? '#322c38' : (x + course * 5) % 14 === 1 || y % 8 === 0 ? '#2a2632' : '#1c1a24'
  }
  grid.rect(88, 124, 312, 196, basalt)
  for (let x = 88; x < 312; x += 16) {
    grid.polygon([[x, 124], [x + 6, 106], [x + 12, 124]], (px) => (px < x + 6 ? '#2a2832' : '#14121a'))
  }
  // The mint's furnace chimneys, rising behind the wall.
  for (const x of [128, 272]) {
    grid.rect(x - 6, 88, x + 6, 124, basalt)
    grid.rect(x - 8, 84, x + 8, 88, '#2a2632')
    grid.rect(x - 4, 82, x + 4, 84, '#ff8a2a')
  }
  for (const [x0, x1, top] of [[56, 104, 64], [296, 344, 64], [168, 232, 116]] as const) {
    grid.rect(x0, top, x1, 196, basalt)
    grid.polygon([[x0 - 6, top], [(x0 + x1) / 2, top - 44], [x1 + 6, top]], (x, y) => ((y % 6 === 5) ? '#0a0810' : x < (x0 + x1) / 2 ? '#2a2832' : '#14121a'))
    for (const row of top < 80 ? [top + 16, top + 44] : [top + 12]) {
      for (const wx of [x0 + 10, x1 - 16]) {
        grid.rect(wx, row, wx + 6, row + 10, (x, y) => (y === row ? '#fff0b0' : x === wx + 3 ? '#a8401a' : '#ffb03a'))
        grid.ellipse(wx + 3, row, 3, 3, (_x, y) => (y > row ? null : '#ffb03a'))
      }
    }
  }
  // The gate, wide open, the furnace glow pouring out of it behind a raised portcullis.
  grid.rect(184, 164, 216, 196, (x, y) => (y < 172 ? '#fff0b0' : hash(x, y) < 0.1 ? '#ffd27a' : '#ffb03a'))
  grid.ellipse(200, 164, 16, 16, (_x, y) => (y > 164 ? null : '#fff0b0'))
  for (let x = 186; x < 216; x += 6) {
    grid.rect(x, 148, x + 1, 160, '#14121a')
  }
  grid.rect(184, 160, 216, 162, '#14121a')

  // ── Red banners on the towers, and an iron cage hanging from a beam ──
  for (const x of [132, 268]) {
    prop(grid, (layer) => {
      layer.rect(x, 128, x + 8, 152, (px, py) => ((px + py) % 11 === 0 ? '#6a1212' : px < x + 2 ? '#a82424' : '#8a1a1a'))
      layer.polygon([[x, 152], [x + 4, 158], [x + 8, 152]], '#8a1a1a')
      layer.rect(x + 2, 136, x + 6, 140, '#1a1218')
      layer.rect(x - 1, 127, x + 9, 127, '#c8a040')
    }, LAVALIGHT)
  }
  prop(grid, (layer) => {
    layer.rect(232, 80, 264, 82, '#2a2832')
    for (let y = 83; y < 100; y += 3) {
      layer.rect(251, y, 253, y + 1, '#5a5864')
    }
    layer.rect(242, 100, 262, 122, (x, y) => (x % 4 === 2 || y === 100 || y === 122 || y === 111 ? '#5a5864' : null))
    layer.polygon([[242, 100], [252, 94], [262, 100]], '#4a4854')
  }, LAVALIGHT)

  // ── The lava river: a crust of black plates drifting on it, bright seams between them ──
  grid.rect(0, 192, width - 1, 228, (x, y) => {
    const plate = Math.sin(x / 11 + Math.sin(y / 5) * 2) + Math.sin(y / 3.5 - x / 23)
    if (plate > 1.2) {
      return y % 3 === 0 ? '#3a1a14' : '#2a1410'
    }
    if (plate > 0.9) {
      return '#fff1c4'
    }
    return hash(x, y) < 0.1 ? '#ffd27a' : plate < -1 ? '#c8420f' : '#e25a14'
  })
  // The bridge: black stone slabs across the fire, lit red along their edges.
  grid.polygon([[176, 192], [224, 192], [240, 232], [160, 232]], (x, y) => {
    const slab = Math.floor((y - 192) / 8)
    if ((y - 192) % 8 === 7) {
      return '#0a0810'
    }
    const t = (y - 192) / 40
    const [left, right] = [176 - 16 * t, 224 + 16 * t]
    if (x - left < 2 || right - x < 2) {
      return '#c8420f'
    }
    return (x + slab * 7) % 13 === 0 ? '#0a0810' : '#2a2832'
  })

  // ── Lava pouring down the cliffs either side of the fortress ──
  for (const [x, top] of [[96, 112], [304, 104]] as const) {
    grid.rect(x, top, x + 6, 220, (px, py) => ((py * 2 + px) % 9 === 0 ? '#fff1c4' : px === x + 3 ? '#ffd27a' : px === x || px === x + 6 ? '#c8420f' : '#ff8a2a'))
    grid.ellipse(x + 3, 220, 10, 4, (px, py) => (hash(px, py) < 0.4 ? '#fff1c4' : '#ffb03a'))
  }

  // ── The obsidian ledge you stand on: glassy black, cracked, glowing from below ──
  grid.polygon([[0, 224], [80, 220], [160, 228], [240, 228], [320, 220], [400, 224], [400, height], [0, height]], (x, y) => {
    const facet = (Math.floor(x / 22) + Math.floor(y / 14)) % 3
    const base = y > 268 ? '#0e0c12' : facet === 0 ? '#22202a' : facet === 1 ? '#1a1820' : '#14121a'
    return hash(x, y) < 0.02 ? '#4a4458' : base
  })
  grid.polygon([[0, 224], [80, 220], [160, 228], [240, 228], [320, 220], [400, 224], [400, 228], [320, 224], [240, 232], [160, 232], [80, 224], [0, 228]], '#c8420f')
  for (const [x0, y0, x1, y1] of [[28, 236, 68, 260], [68, 260, 56, 292], [300, 240, 344, 264], [344, 264, 328, 296], [140, 272, 184, 284]] as const) {
    grid.line(x0, y0, x1, y1, '#f07a1e')
    grid.line(x0 + 1, y0, x1 + 1, y1, '#ffd27a')
    grid.line(x0 + 2, y0, x1 + 2, y1, '#a8300f')
  }

  // ── Purple obsidian crystals, and a mine cart on rails, heaped with fresh gold ──
  for (const [x, tall] of [[112, 20], [120, 12], [296, 24], [304, 14]] as const) {
    prop(grid, (layer) => {
      layer.polygon([[x - 4, 236], [x, 236 - tall], [x + 4, 236]], (px) => (px < x - 1 ? '#c8a0f0' : px < x + 1 ? '#9a6ad8' : '#5a3a8a'))
    }, LAVALIGHT)
  }
  grid.rect(80, 264, 320, 265, '#6a6470')
  grid.rect(80, 270, 320, 271, '#6a6470')
  for (let x = 84; x < 320; x += 12) {
    grid.rect(x, 262, x + 3, 273, (px) => (px === x ? '#4a3428' : '#2e1e16'))
  }
  prop(grid, (layer) => {
    layer.polygon([[182, 244], [218, 244], [214, 262], [186, 262]], (x, y) => (y === 244 ? '#6a6478' : x < 190 ? '#5a5464' : x > 210 ? '#2a2632' : (y - 244) % 6 === 5 ? '#2a2632' : '#4a4452'))
    for (const bx of [190, 202, 210]) {
      layer.rect(bx, 246, bx + 1, 260, '#6a6478')
    }
    layer.ellipse(200, 242, 15, 6, (x, y) => {
      if (y > 244) {
        return null
      }
      const coin = (x + y * 3) % 5 === 0
      return coin ? '#fff1a8' : hash(x, y) < 0.2 ? '#ffe070' : y < 240 ? '#ffd24a' : '#d8a02a'
    })
    for (const wx of [190, 210]) {
      layer.ellipse(wx, 266, 4, 4, (x, y) => (Math.hypot(x - wx, y - 266) < 1.5 ? '#8a8494' : '#1a1820'))
    }
  }, LAVALIGHT)
  // A few coins spilled on the ledge.
  for (const [x, y] of [[176, 258], [224, 262], [230, 256]] as const) {
    grid.ellipse(x, y, 2, 1, '#ffd24a')
  }
  return grid
}

/** Where the lava glows brightest, for the slow pulse drawn over it. */
export const LAVA_GLOWS: readonly Point[] = [[40, 104], [150, 104], [100, 18], [24, 124], [162, 126]]

// ── A desert filled with the bones of dead gods ──────────────────────────────

/** One colossal rib, curving up out of the sand and in toward the spine. */
/** One of a dead god's ribs, rising out of the sand and curving over: thick at the root, lit along one side, cracked. */
function godRib(layer: PixelGrid, baseX: number, baseY: number, tall: number, lean: number): void {
  for (let step = 0; step <= tall; step++) {
    const along = step / tall
    const x = baseX + lean * along * along
    const y = baseY - step
    const half = 5.2 - along * 2.8
    layer.rect(Math.round(x - half), y, Math.round(x + half), y, (px) => {
      if ((step * 7 + px * 3) % 41 === 0) {
        return '#8a7e64'
      }
      return px < x - half / 3 ? '#fbf4e2' : px < x + half / 2 ? '#dcd0b4' : '#a89c80'
    })
  }
  // A crack running up part of the bone.
  const crackAt = Math.floor(tall * 0.35)
  for (let step = crackAt; step < crackAt + 14; step++) {
    const along = step / tall
    layer.set(Math.round(baseX + lean * along * along + Math.sin(step) * 0.8), baseY - step, '#7a6e56')
  }
}

export function paintBoneDesert(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  const SAND = 192
  // ── A sunset sky going from violet to gold, the first stars out, the sun low and swollen in the heat ──
  grid.rect(0, 0, width - 1, SAND, bands([[0, '#2e1a4e'], [24, '#3a2058'], [44, '#5a2a62'], [66, '#7a3a68'], [88, '#a44c5a'], [110, '#c8604a'], [132, '#e47e44'], [154, '#f09a48'], [172, '#f8bc64'], [186, '#f8cf78']]))
  for (let index = 0; index < 40; index++) {
    const [x, y] = [(index * 97 + 31) % width, (index * 41 + 7) % 60]
    grid.set(x, y, index % 4 ? '#c8b0e0' : '#ffffff')
  }
  for (const [radius, color] of [[40, '#f8c070'], [33, '#fcd890']] as const) {
    grid.ellipse(100, 132, radius, radius, (x, y) => (hash(x, y) < 0.5 ? mix(grid.get(x, y) ?? '#f09a48', color, 0.35) : null))
  }
  grid.ellipse(100, 132, 26, 26, (x, y) => (Math.hypot(x - 100, y - 132) > 23 ? '#fff0b8' : '#fff8dc'))
  for (const y of [140, 150, 158]) {
    // Heat shimmer: dark bands of haze across the sun's lower half.
    grid.rect(70, y, 130, y + 1, (x) => (Math.hypot(x - 100, y - 132) < 26 ? '#f8d890' : null))
  }

  // ── Far mesas and dunes, and the spines of other dead giants tiny on the horizon ──
  grid.polygon([[230, 172], [244, 150], [290, 148], [302, 172]], (x) => (x < 250 ? '#a8604a' : '#8a4a3e'))
  grid.polygon([[0, 184], [72, 160], [168, 180], [260, 156], [400, 180], [400, 200], [0, 200]], (x, y) => (y < 172 && x > 230 ? '#a86440' : '#b4703e'))
  for (const [x, tall] of [[28, 18], [44, 22], [60, 16], [352, 20], [368, 24], [384, 18]] as const) {
    grid.polygon([[x - 4, 176], [x + 1, 176 - tall], [x + 4, 176]], (px) => (px < x ? '#ece0c4' : '#c8b898'))
  }

  // ── The sand floor under the bones, in bands from warm gold to shadow ──
  grid.rect(0, SAND, width - 1, height - 1, (x, y) => {
    const ripple = (Math.floor(x / 3) + Math.floor(y * 1.8) + Math.floor(Math.sin(x / 17) * 3)) % 9 === 0
    const base = y < 232 ? '#e4a860' : y < 272 ? '#d0924e' : '#b87a3e'
    return ripple ? shade(base, -0.08) : hash(x, y) < 0.04 ? shade(base, 0.08) : base
  })

  // ── A far-off caravan crawling along the dunes, behind the bones: camels laden with packs, a rider on the first ──
  // The far dune's crest, so each camel walks on it rather than above it.
  const duneTop = (x: number) => (x < 168 ? 160 + ((x - 72) * 20) / 96 : 180 - ((x - 168) * 24) / 92)
  for (let index = 0; index < 4; index++) {
    const x = 128 + index * 16
    const feet = Math.round(duneTop(x + 5)) + 3
    grid.ellipse(x + 4, feet, 7, 1.5, '#8a4e2c')
    grid.ellipse(x + 5, feet - 6, 5, 3, '#5a3a24')
    grid.rect(x + 9, feet - 12, x + 10, feet - 7, '#5a3a24')
    grid.rect(x + 9, feet - 13, x + 12, feet - 12, '#5a3a24')
    for (const leg of [x + 2, x + 8]) {
      grid.rect(leg, feet - 4, leg, feet, '#2e1a10')
    }
    grid.rect(x + 2, feet - 12, x + 7, feet - 9, index ? '#e8d8b8' : '#3a3a7a')
  }

  // ── The great ribcage, arching over the sand like the ribs of a hall, and the spine along their tips ──
  prop(grid, (layer) => {
    for (const [baseX, tall, lean] of [[16, 132, 60], [56, 144, 52], [96, 148, 40], [136, 136, 28], [176, 112, 16]] as const) {
      godRib(layer, baseX, 208, tall, lean)
    }
    for (let x = 68; x < 200; x += 12) {
      const y = 56 + (x - 68) * 0.32
      layer.ellipse(x, y, 7, 6, (px, py) => (py < y - 3 ? '#fbf4e2' : px < x ? '#ece2c8' : '#b0a488'))
      layer.polygon([[x - 2, y - 3], [x + 2, y - 18], [x + 5, y - 3]], (px) => (px < x + 1 ? '#e4d8bc' : '#b0a488'))
      layer.rect(x + 5, Math.round(y), x + 6, Math.round(y + 1), '#7a6e56')
    }
  })
  // Sand banked up against the root of every rib.
  for (const x of [16, 56, 96, 136, 176]) {
    grid.ellipse(x, 210, 12, 4, (_px, py) => (py < 208 ? '#f0b86e' : '#e4a860'))
  }

  // ── A god's skull, half sunk on its side, bigger than a castle gate: a long beast's head with one great horn ──
  const bone = (x: number, left: number, right: number) => (x < left ? '#fbf4e2' : x < right ? '#dcd0b4' : '#a89c80')
  prop(grid, (layer) => {
    // The horn, curving up and back off the crown in a thick ridged sweep, tapering to a point.
    for (let step = 0; step <= 60; step++) {
      const t = step / 60
      const x = 338 + Math.sin(t * 2.4) * 22 - t * 30
      const y = 104 - t * 92
      const half = 9 * (1 - t) + 1
      layer.rect(Math.round(x - half), Math.round(y), Math.round(x + half), Math.round(y), (px) => (step % 8 === 0 ? '#b0a488' : bone(px, x - half / 3, x + half / 2)))
    }
    // The cranium: a broad dome at the back of the head.
    layer.polygon([[296, 112], [326, 96], [364, 98], [386, 120], [392, 158], [384, 196], [340, 210], [300, 196]], (x, y) => (hash(x, y) < 0.012 ? '#b0a488' : bone(x, 320, 368)))
    // The long snout running down and forward into the sand.
    layer.polygon([[300, 118], [266, 140], [238, 170], [228, 198], [234, 210], [302, 210], [318, 186]], (x, y) => (hash(x, y) < 0.012 ? '#b0a488' : bone(x, 262, 300)))
    // A heavy brow ridge, overhanging the eye.
    layer.polygon([[276, 134], [304, 118], [326, 124], [318, 138], [286, 144]], (x) => (x < 296 ? '#fffaf0' : '#e8dcc4'))
    // The eye socket: deep, slanted, with an ember still burning far back inside it.
    layer.polygon([[282, 144], [312, 138], [318, 160], [300, 172], [284, 164]], (x, y) => (y < 148 ? '#3a2226' : x < 290 ? '#2a181c' : '#1c1014'))
    layer.ellipse(296, 156, 4, 4, (x, y) => (Math.hypot(x - 296, y - 156) < 2 ? '#ffe08a' : '#ffb03a'))
    // A cheekbone under the eye, and the nostrils near the tip of the snout.
    layer.line(282, 176, 320, 168, '#b0a488')
    layer.line(282, 177, 320, 169, '#fbf4e2')
    layer.polygon([[238, 186], [246, 181], [248, 183], [240, 188]], '#2e1a1e')
    // Fangs along the upper jaw, the long ones sinking into the sand.
    for (const [x, long] of [[240, 6], [252, 4], [264, 12], [278, 5], [290, 5], [302, 10]] as const) {
      layer.polygon([[x, 200], [x + 6, 200], [x + 3, 200 + long]], (px) => (px < x + 3 ? '#fbf4e2' : '#c8bca0'))
    }
    // Cracks across the dome, and runes carved along them.
    layer.line(330, 104, 348, 130, '#6a5e48')
    layer.line(348, 130, 340, 150, '#6a5e48')
    layer.line(340, 150, 352, 172, '#6a5e48')
    layer.line(366, 120, 378, 142, '#6a5e48')
    for (const [x, y] of [[304, 120], [312, 116], [320, 122], [336, 120], [280, 176], [356, 172]] as const) {
      layer.rect(x, y, x + 3, y, '#ffb03a')
      layer.rect(x + 1, y + 1, x + 1, y + 3, '#ffd27a')
      layer.set(x + 3, y + 2, '#ffb03a')
    }
  })
  grid.polygon([[248, 208], [300, 200], [360, 204], [396, 210], [396, 216], [248, 216]], (_x, y) => (y < 206 ? '#f0b86e' : '#e4a860'))

  // ── Vultures perched on top of the ribs, hunched, wings folded, waiting ──
  for (const [baseX, tall, lean, along] of [[56, 144, 52, 0.8], [96, 148, 40, 0.74], [136, 136, 28, 0.66]] as const) {
    const [x, y] = [Math.round(baseX + lean * along * along), Math.round(208 - tall * along - 4)]
    prop(grid, (layer) => {
      // The body, leaning forward, with the folded wings draping down behind it to a ragged tail.
      layer.polygon([[x - 6, y - 4], [x - 1, y - 11], [x + 5, y - 9], [x + 6, y - 3], [x + 2, y + 1], [x - 4, y + 1]], (px) => (px < x - 2 ? '#3a2428' : '#2a1a1e'))
      layer.polygon([[x - 6, y - 5], [x - 10, y + 2], [x - 8, y + 3], [x - 5, y - 1]], '#241418')
      layer.line(x - 1, y - 9, x + 3, y - 5, '#4a3034')
      // A ruff of pale feathers, then the bare pink neck craning forward to a hooked yellow beak.
      layer.rect(x + 2, y - 11, x + 6, y - 9, '#c8b8a8')
      layer.line(x + 5, y - 11, x + 8, y - 15, '#c86a6a')
      layer.ellipse(x + 9, y - 16, 2, 1.6, '#d87a7a')
      layer.rect(x + 11, y - 16, x + 12, y - 15, '#e8c060')
      layer.set(x + 9, y - 17, '#140a0c')
      // Talons gripping the bone.
      layer.rect(x - 2, y + 2, x - 2, y + 3, '#e8c060')
      layer.rect(x + 2, y + 2, x + 2, y + 3, '#e8c060')
    })
  }

  // ── Dunes in front, wind-rippled, burying everything ──
  grid.polygon([[0, 208], [100, 224], [220, 208], [320, 220], [400, 204], [400, height], [0, height]], (x, y) => {
    const ripple = (Math.floor(x / 4) + Math.floor(y * 0.9 + Math.sin(x / 13) * 4)) % 7 === 0
    const base = y > 272 ? '#c4843e' : y > 248 ? '#d89a54' : '#e8ae68'
    return ripple ? shade(base, -0.1) : hash(x, y) < 0.03 ? '#f8d898' : base
  })
  grid.polygon([[0, 208], [100, 224], [220, 208], [320, 220], [400, 204], [400, 208], [320, 224], [220, 212], [100, 228], [0, 212]], '#f4c27c')

  // ── A nomad tent striped red and indigo, guy ropes pegged in the sand, a lantern by the door ──
  prop(grid, (layer) => {
    layer.polygon([[78, 226], [108, 190], [138, 226]], (x, y) => {
      const stripe = Math.floor((x - 108) / 5 + (y - 190) * 0.08)
      return (stripe & 1 ? '#a83a3a' : '#3a3a7a')
    })
    layer.polygon([[98, 226], [108, 206], [118, 226]], '#2a1418')
    layer.polygon([[108, 206], [118, 226], [124, 226]], '#c84a4a')
    layer.rect(107, 184, 109, 192, '#5a3a24')
    layer.rect(105, 182, 111, 184, '#e8c060')
  })
  for (const [x0, y0, x1] of [[86, 214, 64], [130, 214, 154]] as const) {
    grid.line(x0, y0, x1, 228, '#8a6a46')
    grid.rect(x1 - 1, 226, x1 + 1, 230, '#5a3a24')
  }
  prop(grid, (layer) => {
    layer.rect(140, 204, 141, 226, '#5a3a24')
    layer.rect(138, 202, 147, 203, '#5a3a24')
    layer.rect(143, 205, 147, 212, (x, y) => (x === 143 || x === 147 ? '#3a2614' : y < 208 ? '#fff0b0' : '#ffcf5a'))
  })

  // ── Half-buried bones, hardy succulents in pink bloom, and bright shards of broken pottery ──
  for (const [x, y, length] of [[36, 256, 32], [128, 276, 22], [236, 252, 28], [352, 272, 36]] as const) {
    prop(grid, (layer) => {
      layer.line(x, y, x + length, y - 6, '#f4ecd8')
      layer.line(x, y + 1, x + length, y - 5, '#dcd0b4')
      layer.line(x, y + 2, x + length, y - 4, '#a89c80')
      layer.ellipse(x + length, y - 6, 3, 3, (px) => (px < x + length ? '#fbf4e2' : '#c8bca0'))
      layer.ellipse(x, y + 1, 2.5, 2.5, (px) => (px < x ? '#fbf4e2' : '#c8bca0'))
    })
    grid.ellipse(x + length * 0.5, y + 1, length * 0.3, 1.5, (_px, py) => (py > y ? '#f0b86e' : null))
  }
  for (const [x, y] of [[200, 248], [264, 236], [104, 260], [300, 264]] as const) {
    prop(grid, (layer) => {
      for (const [dx, tall] of [[-4, 6], [0, 9], [4, 7], [-2, 5], [2, 6]] as const) {
        layer.ellipse(x + dx, y - tall / 2, 1.6, tall / 2, dx < 0 ? '#7aaa5a' : '#5a8a4a')
      }
      for (const [dx, dy] of [[0, -10], [-4, -7], [4, -8]] as const) {
        layer.rect(x + dx, y + dy, x + dx + 1, y + dy + 1, '#ff8aa8')
      }
    })
  }
  for (const [x, y, color] of [[224, 264, '#2a8aaa'], [236, 272, '#e88a3a'], [160, 280, '#2a8aaa'], [280, 284, '#c8a040']] as const) {
    grid.polygon([[x, y], [x + 5, y - 1], [x + 4, y + 2], [x + 1, y + 3]], color)
    grid.set(x + 1, y, mix(color, '#ffffff', 0.5))
  }
  return grid
}

/** Where sand blows across the bones. */
export const DESERT_SAND: readonly Point[] = [[20, 118], [64, 108], [120, 124], [40, 136], [150, 112], [96, 142]]

// ── The Old Watch Fort's burned gate, at dusk ───────────────────────────────

export function paintBurnedGate(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  const GROUND = 204
  const [sunX, sunY] = [200, 176]
  // ── The same sunset as the fort yard, the sun low and seen through the broken arch ──
  const sky = smoothBands([[0, '#2a1e3a'], [40, '#4a2a44'], [80, '#7a3a42'], [120, '#b05a3a'], [160, '#d8823a'], [196, '#e8a04a']])
  grid.rect(0, 0, width - 1, 196, sky)
  grid.ellipse(sunX, sunY, 44, 44, (x, y) => {
    const fade = 1 - Math.hypot(x - sunX, y - sunY) / 44
    return fade * 0.8 > bayer(x, y) ? mix(grid.get(x, y) ?? '#d8823a', '#fff0c0', fade * 0.45) : null
  })
  grid.ellipse(sunX, sunY, 16, 16, (x, y) => (y > 186 ? null : Math.hypot(x - sunX, y - sunY) > 12 ? '#f0b85a' : '#fff0c0'))
  // The road running away through the arch to low hills.
  grid.polygon([[0, 188], [120, 176], [280, 180], [400, 186], [400, 206], [0, 206]], '#2e2232')
  grid.polygon([[188, 186], [212, 186], [236, GROUND], [164, GROUND]], '#6a4a3a')

  // ── Two gate towers, the same stone as the fort, scorched black from the ground up, battlements broken ──
  for (const [left, right] of [[36, 140], [260, 364]] as const) {
    fineMasonry(grid, left, 44, right, GROUND + 12, '#5e5660', 16, 10)
    for (let x = left; x < right; x += 24) {
      const broken = hash(x, left) < 0.35
      if (!broken) {
        fineMasonry(grid, x, 28, x + 14, 43, '#5e5660', 8, 5)
      }
    }
    grid.rect(left, 44, right, GROUND + 12, (x, y) => {
      // Soot climbing the walls in tongues, thickest at the foot.
      const reach = 110 + Math.sin(x / 9) * 24 + Math.sin(x / 23) * 18
      const depth = (y - reach) / 60
      return depth > 0 && depth > bayer(x, y) * 0.9 ? mix(grid.get(x, y) ?? '#5e5660', '#14100f', Math.min(0.85, depth)) : null
    })
    const middle = (left + right) / 2
    grid.rect(middle - 3, 84, middle + 3, 108, '#120c10')
    // The inner corner of each tower catches the sunset coming through the arch.
    const inner = left < 200 ? right : left
    grid.rect(inner - 2, 44, inner + 2, GROUND, (x, y) => {
      const cell = grid.get(x, y)
      return cell ? mix(cell, '#e8904a', 0.3 * (1 - Math.abs(x - inner) / 3)) : null
    })
  }
  // ── The towers broken up: chunks bitten out of their edges, bricks fallen out, cracks, and moss in the damp ──
  for (const [left, right] of [[36, 140], [260, 364]] as const) {
    // Chunks missing from the outer edge and the top, the sky showing through.
    const outer = left < 200 ? left : right
    for (const [y, bite] of [[44, 18], [64, 10], [96, 14], [150, 8]] as const) {
      grid.rect(outer - (outer === left ? 0 : bite), y, outer + (outer === left ? bite : 0), y + 12 + (bite % 7), (x, py) => {
        const depth = outer === left ? x - outer : outer - x
        return depth < bite * (1 - (py - y) / 24) && hash(x, py) < 0.85 ? sky(x, py) : null
      })
    }
    // Bricks fallen out of the wall: dark holes, their top and inner edge in shadow, the far edge catching light.
    for (let index = 0; index < 11; index++) {
      const bx = left + 8 + Math.floor(hash(index, left) * ((right - left - 24) / 16)) * 16 + (Math.floor(hash(left, index) * 16) % 2 ? 8 : 0)
      const by = 52 + Math.floor(hash(index + 7, left) * 14) * 10
      grid.rect(bx, by, bx + 14, by + 8, (x, y) => (y === by || x === bx ? '#0a0808' : x === bx + 14 || y === by + 8 ? '#3a3238' : '#1a1416'))
    }
    // Cracks wandering through the stone.
    for (let crack = 0; crack < 3; crack++) {
      let [x, y] = [left + 14 + hash(crack, right) * (right - left - 28), 50 + hash(right, crack) * 60]
      for (let step = 0; step < 40; step++) {
        grid.set(Math.round(x), Math.round(y), '#1a1416')
        grid.set(Math.round(x) + 1, Math.round(y), mix(grid.get(Math.round(x) + 1, Math.round(y)) ?? '#5e5660', '#1a1416', 0.4))
        x += (hash(step, crack + left) - 0.5) * 3
        y += 1.6
      }
    }
    // Moss: thick along the foot of the walls, creeping up the seams and into the gaps, a few strands trailing down.
    grid.rect(left, 44, right, GROUND + 12, (x, y) => {
      const cell = grid.get(x, y)
      if (!cell || cell === sky(x, y)) {
        return null
      }
      const damp = Math.max(0, (y - 160) / 80)
      const seam = (y + 1) % 10 === 0
      const chance = damp * 0.3 + (seam ? 0.04 : 0)
      const clump = hash(Math.floor(x / 2), Math.floor(y / 2))
      if (clump >= chance) {
        return null
      }
      // Moss tinting the stone rather than painting over it, brighter where it catches the light.
      return mix(cell, hash(x, y) < 0.35 ? '#6a9a44' : '#3a6a2a', 0.65)
    })
    for (const x of [left + 20, left + 62, right - 30]) {
      for (let y = 120; y < 120 + 14 + (x % 9); y++) {
        grid.set(x + Math.round(Math.sin(y / 3)), y, y % 3 ? '#3a6a2a' : '#5a8a3a')
      }
    }
  }

  // What's left of the arch: its first courses still jutting from each tower, broken off short.
  for (const [inner, side] of [[140, 1], [260, -1]] as const) {
    for (const [index, [reach, y]] of ([[18, 46], [12, 58], [6, 70]] as const).entries()) {
      const [x0, x1] = side > 0 ? [inner, inner + reach] : [inner - reach, inner]
      grid.rect(x0, y, x1, y + 11, (x, py) => {
        // A ragged broken end.
        if ((side > 0 ? x > x1 - 3 : x < x0 + 3) && hash(x, py) < 0.5) {
          return null
        }
        return py === y ? '#7a7078' : py === y + 11 ? '#2a2428' : (x + index * 5) % 12 === 0 ? '#3a3238' : '#5e5660'
      })
    }
  }

  // ── The gate itself: one door hanging open off its hinges, charred, embers glowing in its cracks; the other fallen ──
  prop(grid, (layer) => {
    layer.polygon([[140, 112], [168, 124], [168, 220], [140, 216]], (x, y) => {
      if ((x - 140) % 7 === 0) {
        return '#0e0a08'
      }
      return hash(x, y) < 0.04 ? '#e2803a' : hash(y, x) < 0.03 ? '#ffb03a' : '#241812'
    })
    for (const y of [140, 188]) {
      layer.line(141, y, 167, y + 10, '#3a3a40')
      layer.line(141, y + 1, 167, y + 11, '#2a2a30')
    }
    layer.rect(138, 132, 141, 136, '#4a4a52')
    layer.rect(138, 196, 141, 200, '#4a4a52')
  })
  prop(grid, (layer) => {
    layer.polygon([[214, 226], [286, 214], [294, 230], [222, 244]], (x, y) => ((x - 214) % 8 === 0 ? '#0e0a08' : hash(x, y) < 0.04 ? '#e2803a' : '#2a1c14'))
    layer.line(230, 230, 286, 220, '#3a3a40')
  })
  // Charred beams leaning against the towers.
  for (const [x0, y0, x1, y1] of [[144, 216, 176, 132], [256, 212, 236, 148]] as const) {
    for (let thick = 0; thick < 4; thick++) {
      grid.line(x0 + thick, y0, x1 + thick, y1, thick === 1 ? '#3a2214' : '#120c0a')
    }
    grid.set(x1, y1, '#ff7a2a')
  }

  // ── The torn crimson-and-gold banner still hanging from the left tower ──
  prop(grid, (layer) => {
    layer.rect(112, 86, 130, 87, '#3a2a1e')
    layer.rect(114, 88, 128, 130, (x, y) => {
      if (y > 120 && hash(x, y) < (y - 120) / 14) {
        return null
      }
      return x === 120 || x === 121 ? '#e8b33a' : (x + y) % 9 === 0 ? '#6a1418' : '#8a1a1e'
    })
  })

  // ── The ground before the gate: trampled earth, the road's ruts, rubble, spent arrows, scorched shields ──
  grid.rect(0, GROUND, width - 1, height - 1, (x, y) => {
    const base = y < 240 ? '#4a3a2e' : y < 272 ? '#3a2c24' : '#2a201a'
    return hash(x, y) < 0.07 ? '#5a4836' : hash(y, x) < 0.05 ? '#1e1712' : base
  })
  grid.polygon([[164, GROUND], [236, GROUND], [300, height], [100, height]], (x, y) => {
    const t = (y - GROUND) / (height - GROUND)
    const rut = Math.abs(x - (200 - 36 - 64 * t + (72 + 128 * t) * 0.3)) < 1 + t || Math.abs(x - (200 - 36 - 64 * t + (72 + 128 * t) * 0.7)) < 1 + t
    // Sunset light lying along the road toward you.
    return rut ? '#4a3a2c' : hash(x, y) < 0.06 ? '#7a6050' : mix('#6a5444', '#584838', t)
  })
  for (const [x, y, size] of [[64, 240, 14], [84, 258, 9], [332, 248, 16], [356, 268, 10], [296, 274, 7]] as const) {
    prop(grid, (layer) => {
      layer.ellipse(x, y, size, size * 0.6, (px, py) => (py < y - size * 0.2 ? '#7a7078' : px < x ? '#5e5660' : '#4a444c'))
    })
  }
  for (const [x, y] of [[240, 248], [256, 264], [224, 280], [120, 272]] as const) {
    grid.line(x, y, x + 6, y - 14, '#2a1a10')
    grid.line(x + 6, y - 14, x + 8, y - 16, '#c8c0a8')
    grid.rect(x - 1, y, x + 1, y + 1, '#5a4a3a')
  }
  for (const [x, y, left, right] of [[96, 252, '#3a3e4a', '#6a5a3a'], [312, 264, '#5a4e36', '#2e3a30']] as const) {
    prop(grid, (layer) => {
      layer.ellipse(x, y, 9, 7, (px, py) => (hash(px, py) < 0.2 ? '#1a1412' : px < x ? left : right))
      layer.rect(x, y - 7, x, y + 7, '#3a2a1e')
    })
  }

  // ── An overturned cart by the road, apples spilled from it ──
  prop(grid, (layer) => {
    layer.polygon([[262, 238], [318, 226], [322, 250], [266, 262]], (x, y) => ((x - 262) % 9 === 0 ? '#3a2412' : (x + y) % 11 === 0 ? '#5a3a1e' : '#6a4a2a'))
    layer.polygon([[256, 230], [282, 218], [288, 228], [262, 240]], '#3a4250')
  })
  prop(grid, (layer) => wheel(layer, 302, 260, 10))
  for (const [x, y] of [[268, 268], [276, 274], [262, 278], [288, 280]] as const) {
    grid.ellipse(x, y, 2.5, 2.5, (px, py) => (py < y ? '#c84a3a' : px < x ? '#a8322a' : '#7a2420'))
    grid.set(x, y - 3, '#4a6a2a')
  }

  // ── Crows along the broken battlements ──
  for (const [x, y] of [[132, 40], [272, 36], [286, 42]] as const) {
    grid.ellipse(x + 3, y + 2, 4, 2.5, '#14101a')
    grid.polygon([[x + 6, y], [x + 9, y + 1], [x + 6, y + 2]], '#14101a')
    grid.rect(x + 9, y + 1, x + 10, y + 1, '#c8a040')
    grid.line(x - 1, y + 3, x - 4, y + 5, '#14101a')
  }
  return grid
}

/** Where the gate's charred timbers still smoulder. */
export const GATE_EMBERS: readonly Point[] = [[77, 84], [88, 66], [118, 74], [77, 104]]

// ── Harrow Ford, as Holt tells it: mud, a red river, and a broken bridge ─────

export function paintHarrowFord(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  const OVERCAST: PropLight = { top: '#d8d4c8', side: '#a8a49a' }
  // ── A low storm sky, heavy cloud rolling over, a pale break in it high on the left ──
  grid.rect(0, 0, width - 1, 170, smoothBands([[0, '#3a3e48'], [50, '#5a5e66'], [100, '#7a7a78'], [140, '#a89a7e'], [170, '#b8a888']]))
  for (let index = 0; index < 26; index++) {
    const [x, y] = [(index * 89) % width, 8 + ((index * 23) % 90)]
    grid.ellipse(x, y, 34, 10, (px, py) => (hash(px, py) < 0.85 ? (py < y - 3 ? '#7a7e86' : index % 2 ? '#4a4e58' : '#5a5e68') : null))
  }
  grid.ellipse(90, 50, 46, 18, (x, y) => {
    const fade = 1 - Math.hypot((x - 90) / 46, (y - 50) / 18)
    return fade * 0.7 > bayer(x, y) ? mix(grid.get(x, y) ?? '#5a5e66', '#c8c4b4', fade * 0.4) : null
  })
  // Rain falling in sheets across the far hills.
  for (let index = 0; index < 220; index++) {
    const [x, y] = [(index * 37) % width, (index * 61) % 170]
    grid.line(x, y, x - 1, y + 4, mix(grid.get(x, y) ?? '#5a5e66', '#c8ccd4', 0.25))
  }

  // ── The far bank, the enemy's spears and banners bristling along it, grey in the rain ──
  grid.polygon([[0, 166], [92, 140], [192, 164], [300, 136], [400, 160], [400, 184], [0, 184]], '#4e5448')
  for (let x = 6; x < width; x += 5) {
    // Spears and pennants along the far bank: short with distance, and greyed by the rain between.
    const ground = 166 - Math.round(Math.sin(x / 40) * 6)
    const top = ground - 8 - ((x * 5) % 9)
    grid.line(x, top, x, ground, '#3e4440')
    if (x % 25 === 1) {
      grid.rect(x + 1, top, x + 4, top + 2, x % 2 ? '#7a5a50' : '#8a8060')
    }
  }
  grid.rect(0, 174, width - 1, 182, (x, y) => (hash(x, y) < 0.5 ? '#3e4234' : '#363a2e'))

  // ── The river, churning and stained red, foam streaking downstream ──
  grid.rect(0, 180, width - 1, 238, (x, y) => {
    const current = Math.sin(x / 13 - y * 0.6) + Math.sin(x / 31 + y * 0.3)
    if (current > 1.5 && hash(x, y) < 0.7) {
      return '#d8c8b0'
    }
    const red = 0.35 + 0.25 * Math.sin(x / 47 + y / 9)
    return mix(current > 0.5 ? '#6a5a56' : '#4a3e3c', '#8a2a22', red)
  })

  // ── The old stone bridge, broken in the middle: arches on either side, jagged ends, its stones in the water ──
  for (const [x0, x1, broken] of [[0, 128, 128], [272, 400, 272]] as const) {
    fineMasonry(grid, x0, 144, x1, 196, '#8a8678', 14, 9)
    grid.rect(x0, 140, x1, 144, (x) => (x % 10 < 6 ? '#a8a494' : '#6a675c'))
    for (let cx = x0 + 32; cx < x1; cx += 64) {
      // An arch under the bridge, dark beneath, the river showing through.
      grid.ellipse(cx, 196, 22, 26, (x, y) => (y > 196 ? null : Math.hypot((x - cx) / 22, (y - 196) / 26) > 0.86 ? '#5a574e' : '#2a2624'))
    }
    // The broken end: ragged courses of stone, some fallen.
    for (let y = 140; y < 196; y += 9) {
      const reach = Math.round(hash(broken, y) * 14)
      const side = broken < 200 ? 1 : -1
      grid.rect(Math.min(broken, broken + side * reach), y, Math.max(broken, broken + side * reach), y + 8, (x, py) => (py === y ? '#a8a494' : x % 3 ? '#8a8678' : '#6a675c'))
    }
  }
  for (const [x, y, size] of [[160, 208, 9], [188, 222, 7], [232, 212, 10], [256, 226, 6], [144, 224, 6]] as const) {
    grid.ellipse(x, y, size, size * 0.5, (px, py) => (py < y - 1 ? '#a8a494' : px < x ? '#8a8678' : '#5a584e'))
    grid.ellipse(x + size, y + 2, size * 0.8, 1.5, '#d8c8b0')
  }

  // ── The old king's banner on a pole stuck in the current, still flying ──
  prop(grid, (layer) => {
    layer.rect(200, 112, 202, 228, (x) => (x === 200 ? '#4a3420' : '#2a1a10'))
    layer.polygon([[203, 116], [248, 122], [238, 132], [248, 142], [203, 140]], (x, y) => {
      if ((x * 3 + y * 5) % 37 === 0 || (x > 236 && hash(x, y) < 0.3)) {
        return null
      }
      return (x + y) % 9 === 0 ? '#a8822a' : x < 216 ? '#e0b850' : '#c8a040'
    })
    // A red crown on the gold.
    layer.rect(214, 126, 226, 132, '#7a1a14')
    for (const cx of [214, 219, 224]) {
      layer.rect(cx, 123, cx + 2, 125, '#7a1a14')
    }
  }, OVERCAST)
  grid.ellipse(202, 230, 10, 2, '#d8c8b0')

  // ── The near bank: knee-deep mud, puddles holding the grey sky, boot-prints, a lost boot ──
  grid.rect(0, 232, width - 1, height - 1, (x, y) => {
    const base = y < 260 ? '#4a3c2a' : '#3a2e20'
    if (hash(Math.floor(x / 3), Math.floor(y / 2)) < 0.08) {
      return '#5e4e38'
    }
    return hash(x, y) < 0.05 ? '#241c12' : base
  })
  grid.rect(0, 230, width - 1, 236, (x, y) => (bayer(x, y) < 0.5 ? '#5a4a36' : null))
  for (const [x, y, rx] of [[150, 268, 22], [262, 282, 16], [92, 290, 12]] as const) {
    grid.ellipse(x, y, rx, rx * 0.22, (px, py) => (py < y - 1 ? '#8a8a84' : hash(px, py) < 0.2 ? '#a8a8a0' : '#6a6c6a'))
  }
  for (let index = 0; index < 10; index++) {
    // Boot-prints trudging down to the water.
    const [x, y] = [176 + index * 9 + (index % 2) * 5, 300 - index * 7]
    grid.ellipse(x, y, 2.5, 1.2, '#241c12')
  }
  prop(grid, (layer) => {
    layer.rect(316, 252, 326, 268, (x) => (x < 319 ? '#3a281a' : '#1e140c'))
    layer.rect(316, 268, 340, 274, (x) => (x < 324 ? '#2e2014' : '#1e140c'))
  }, OVERCAST)

  // ── Broken shields and arrows in the mud, and the war standards stuck in it near you ──
  for (const [x, y, left, right] of [[140, 264, '#a8281e', '#e8c040'], [220, 280, '#2a4a8a', '#f4eedc'], [60, 260, '#8a2a22', '#5e1814']] as const) {
    prop(grid, (layer) => {
      layer.polygon([[x - 10, y - 8], [x + 10, y - 8], [x + 8, y + 4], [x, y + 10], [x - 8, y + 4]], (px) => (px < x ? left : right))
      layer.line(x - 6, y - 8, x + 4, y + 8, '#3a2a1e')
      layer.line(x - 5, y - 8, x + 5, y + 8, '#3a2a1e')
    }, OVERCAST)
  }
  for (const [x, y, lean] of [[120, 272, 3], [176, 262, -2], [228, 288, 4], [300, 268, -3]] as const) {
    grid.line(x, y, x + lean, y - 12, '#5a4030')
    grid.rect(x + lean - 1, y - 14, x + lean + 1, y - 12, '#d8d4c8')
  }
  for (const [x, color] of [[104, '#a8281e'], [244, '#2a4a8a']] as const) {
    prop(grid, (layer) => {
      layer.rect(x, 172, x + 1, 252, '#3a2a1e')
      layer.rect(x + 2, 172, x + 20, 192, (px, py) => ((px + py) % 9 === 0 ? shade(color, -0.2) : px < x + 6 ? shade(color, 0.15) : color))
      layer.polygon([[x + 2, 192], [x + 10, 200], [x + 20, 192]], color)
      layer.rect(x + 8, 178, x + 14, 184, '#e8c040')
    }, OVERCAST)
  }

  // ── A dead tree on the near bank, crows in its branches, reeds along the water ──
  prop(grid, (layer) => {
    const [dark, lit] = ['#1e1a18', '#3a3632']
    taper(layer, [296, 256], [292, 196], 8, 5, dark, lit)
    taper(layer, [292, 196], [290, 168], 5, 2, dark, lit)
    taper(layer, [292, 204], [270, 184], 4, 1, dark, lit)
    taper(layer, [293, 192], [314, 172], 3, 1, dark, lit)
    for (const [x, y] of [[270, 180], [312, 168]] as const) {
      layer.ellipse(x, y, 4, 3, '#14101a')
      layer.polygon([[x + 3, y - 2], [x + 6, y - 1], [x + 3, y]], '#14101a')
      layer.rect(x - 5, y, x - 3, y + 1, '#14101a')
    }
  }, OVERCAST)
  for (let x = 84; x < 320; x += 4) {
    if (x > 140 && x < 260) {
      continue
    }
    grid.line(x, 232, x + 1, 216 - ((x * 7) % 8), x % 8 ? '#5a6a3a' : '#7a8a4a')
  }

  // ── A memory: the whole picture washed toward sepia and darkened at its edges, like something half-remembered ──
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const cell = grid.get(x, y)
      if (!cell) {
        continue
      }
      const edge = Math.max(0, Math.hypot((x - 200) / 230, (y - 160) / 190) - 0.6)
      grid.set(x, y, mix(mix(cell, '#8a7a62', 0.22), '#1a1612', Math.min(0.6, edge * 1.4)))
    }
  }
  return grid
}

// ── The Grey Keep's courtyard, in the snow, with ravens on the wall ──────────

export function paintKeepCourtyard(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  const GROUND = 208
  // ── A low winter sky, heavy with snow, paler toward the horizon ──
  grid.rect(0, 0, width - 1, 130, bands([[0, '#363e4e'], [30, '#424a5a'], [60, '#566070'], [90, '#6e7884'], [112, '#8a94a0']]))
  for (const [y, x0, length] of [[24, 20, 140], [44, 220, 160], [70, 60, 120], [86, 260, 110]] as const) {
    grid.rect(x0, y, x0 + length, y + 5, (x, py) => (hash(x, py) < 0.55 ? mix(grid.get(x, py) ?? '#566070', '#9aa2b0', 0.25 - (py - y) * 0.04) : null))
  }

  // ── The great keep, grey on grey, with snow on every ledge and icicles hanging from them ──
  fineMasonry(grid, 112, 20, 292, GROUND, '#5e6068', 20, 12)
  for (let x = 112; x < 290; x += 26) {
    fineMasonry(grid, x, 4, x + 15, 19, '#5e6068', 8, 6)
    grid.rect(x, 2, x + 15, 5, '#eef2f6')
  }
  for (const x of [76, 292]) {
    // A round tower with a slate cone roof, snow-capped, and an arrow slit.
    fineMasonry(grid, x, 52, x + 36, GROUND, '#6e7078', 12, 10)
    grid.rect(x, 52, x + 3, GROUND, '#868890')
    grid.rect(x + 33, 52, x + 36, GROUND, '#4a4c54')
    grid.polygon([[x - 6, 54], [x + 18, 8], [x + 42, 54]], (px, py) => {
      const shingle = (py % 5 === 4) || ((px + Math.floor(py / 5) * 3) % 6 === 0)
      const tone = px < x + 18 ? '#3e4252' : '#2a2e3a'
      return shingle ? shade(tone, -0.25) : tone
    })
    grid.polygon([[x - 6, 54], [x + 2, 40], [x + 6, 44], [x + 12, 34], [x + 18, 30], [x + 24, 36], [x + 30, 32], [x + 42, 54], [x + 36, 50], [x + 28, 44], [x + 18, 46], [x + 8, 50]], '#e8ecf4')
    grid.rect(x + 16, 110, x + 19, 134, '#14161c')
    grid.set(x + 18, 8, '#c8a040')
  }
  // One window lit high in the keep, the warm light the only colour in all that grey.
  grid.rect(188, 68, 210, 96, '#3a3a42')
  grid.ellipse(199, 72, 11, 8, (_x, y) => (y > 72 ? null : '#3a3a42'))
  grid.rect(192, 72, 206, 94, (x, y) => (x === 199 || y === 83 ? '#3a3a40' : y < 78 ? '#fff0b0' : '#ffd27a'))
  grid.ellipse(199, 72, 7, 5, (x, y) => (y > 72 ? null : x === 199 ? '#3a3a40' : '#fff0b0'))
  grid.rect(186, 96, 212, 99, '#eef2f6')
  // Snow along the keep's ledges, with icicles hanging off them.
  for (const y of [60, 140]) {
    grid.rect(112, y, 292, y + 2, '#e8ecf4')
    for (let x = 116; x < 290; x += 7) {
      const length = 2 + ((x * 7) % 5)
      grid.line(x, y + 3, x, y + 2 + length, '#cde4f4')
    }
  }

  // ── The thirty-one banners, stitched this spring, already hanging in tatters ──
  for (let x = 124; x < 280; x += 26) {
    grid.polygon([[x, 88], [x + 16, 88], [x + 16, 132], [x + 13, 126], [x + 10, 138], [x + 6, 128], [x + 3, 136], [x, 128]], (px, py) => ((px * 3 + py * 5) % 31 === 0 ? null : px < x + 3 ? '#4a2434' : px > x + 12 ? '#26121c' : '#3a1c28'))
    grid.rect(x - 1, 86, x + 17, 87, '#5a4030')
    // The house badge, a little silver keep: a broad tower, three merlons, a window, and an arched gate.
    grid.rect(x + 3, 100, x + 13, 114, '#c8c8d0')
    for (const cx of [x + 3, x + 7, x + 11]) {
      grid.rect(cx, 96, cx + 2, 99, '#c8c8d0')
    }
    grid.rect(x + 7, 103, x + 9, 105, '#3a1c28')
    grid.rect(x + 6, 110, x + 10, 114, '#3a1c28')
    grid.rect(x + 7, 109, x + 9, 109, '#3a1c28')
  }

  // ── The curtain wall either side, its merlons capped with snow ──
  fineMasonry(grid, 0, 120, 76, GROUND, '#54565e', 18, 11)
  fineMasonry(grid, 326, 120, width - 1, GROUND, '#54565e', 18, 11)
  for (const x of [4, 28, 52, 336, 360, 384]) {
    fineMasonry(grid, x, 104, x + 14, 119, '#54565e', 8, 5)
    grid.rect(x - 1, 101, x + 15, 105, (px, py) => (py === 101 && (px === x - 1 || px === x + 15) ? null : '#eef2f6'))
    grid.line(x + 4, 106, x + 4, 110, '#cde4f4')
  }
  for (const [x0, x1] of [[0, 76], [326, width - 1]] as const) {
    grid.rect(x0, 118, x1, 121, '#e4e8ee')
  }

  // ── The doors, thrown open on a dark hall, a little light from deep inside ──
  grid.rect(166, 150, 234, GROUND, '#6a6c74')
  grid.ellipse(200, 150, 34, 24, (_x, y) => (y > 150 ? null : '#6a6c74'))
  grid.rect(170, 152, 230, GROUND, '#0c0c12')
  grid.ellipse(200, 152, 30, 20, (_x, y) => (y > 152 ? null : '#0c0c12'))
  grid.ellipse(200, 200, 14, 10, (x, y) => (y > GROUND || hash(x, y) > 0.5 ? null : '#2a2218'))
  prop(grid, (layer) => {
    // The door leaves, heavy planks bound with iron, swung wide.
    for (const [x0, x1, flip] of [[152, 170, -1], [230, 248, 1]] as const) {
      layer.polygon([[flip < 0 ? x1 : x0, 152], [flip < 0 ? x0 : x1, 158], [flip < 0 ? x0 : x1, 216], [flip < 0 ? x1 : x0, GROUND + 2]], (x) => ((x - x0) % 5 === 0 ? '#2a1c12' : '#4a3420'))
      for (const y of [166, 196]) {
        layer.line(x0, y + (flip < 0 ? 3 : 0), x1, y + (flip < 0 ? 0 : 3), '#3a3a42')
      }
    }
  }, SNOWLIGHT)

  // ── Deep snow, soft blue in its hollows, with a trodden path down from the doors ──
  grid.rect(0, GROUND, width - 1, height - 1, (x, y) => {
    const drift = Math.sin(x / 23 + y / 9) * 0.5 + Math.sin(x / 7 - y / 13) * 0.3
    const base = mix('#eef2f6', '#b8c2d2', (y - GROUND) / 90 * 0.6 + (drift < -0.3 ? 0.2 : 0))
    return hash(x, y) < 0.015 ? '#ffffff' : base
  })
  grid.polygon([[178, GROUND], [222, GROUND], [276, height], [124, height]], (x, y) => {
    // Packed snow, grey and trampled, with bootprints in pairs.
    const print = (Math.floor(y / 9) % 2 === 0 ? x - 196 : x - 206) - (y - GROUND) * ((x < 200 ? -1 : 1) * 0.1)
    if (Math.abs(print) < 2 && y % 9 < 4) {
      return '#7a828e'
    }
    return hash(x, y) < 0.2 ? '#98a0ac' : '#a8b0bc'
  })
  // Warm light spilling out of the doors across the path.
  grid.polygon([[172, GROUND], [228, GROUND], [248, 252], [152, 252]], (x, y) => {
    const cell = grid.get(x, y)
    return cell ? mix(cell, '#f0d0a0', 0.4 * (1 - (y - GROUND) / 44)) : null
  })

  // ── A fir tree hung with red ribbons, a star at its tip ──
  prop(grid, (layer) => {
    layer.rect(110, 206, 114, 216, '#4a3020')
    for (const [top, bottom, half] of [[156, 180, 10], [168, 194, 13], [182, 208, 16]] as const) {
      layer.polygon([[112, top], [112 + half, bottom], [112 - half, bottom]], (x, y) => {
        if (y > bottom - 3 && (x + y) % 3 !== 0) {
          return '#e8ecf4'
        }
        return (x * 3 + y) % 9 === 0 ? '#e8ecf4' : x < 112 ? '#2e6040' : '#1e4a2e'
      })
    }
    for (const [x, y] of [[106, 186], [118, 178], [108, 200], [120, 198], [112, 168], [102, 204], [124, 206]] as const) {
      layer.rect(x, y, x + 2, y + 1, '#d8302a')
    }
    layer.polygon([[112, 148], [114, 153], [119, 154], [115, 157], [116, 162], [112, 159], [108, 162], [109, 157], [105, 154], [110, 153]], '#ffd27a')
  }, SNOWLIGHT)

  // ── A sword planted in a drift: someone's last stand, or a marker for the dead ──
  grid.ellipse(77, 272, 14, 4, (x, y) => (y < 271 ? '#f4f6fa' : hash(x, y) < 0.3 ? '#d8dce6' : '#e4e8ee'))
  prop(grid, (layer) => {
    layer.rect(76, 222, 78, 272, (x) => (x === 76 ? '#e0e6ee' : x === 78 ? '#8a929e' : '#c8d0d8'))
    layer.rect(66, 234, 88, 237, (x) => (x < 77 ? '#e0b850' : '#a88a2a'))
    layer.rect(75, 222, 79, 233, (_x, y) => (y % 3 === 0 ? '#3a2418' : '#5a3a20'))
    layer.ellipse(77, 220, 3, 3, '#e0b850')
  }, SNOWLIGHT)

  // ── Holly bushes, stacked firewood under the eaves, and lantern posts ──
  for (const [x, y] of [[272, 224], [292, 232]] as const) {
    prop(grid, (layer) => {
      layer.ellipse(x, y, 11, 7, (px, py) => ((px * 5 + py * 3) % 7 === 0 ? '#3a7a48' : px < x ? '#2a6a3a' : '#1e5a2e'))
      layer.ellipse(x, y - 5, 8, 2, '#eef2f6')
      for (const [dx, dy] of [[-5, -1], [2, 1], [6, -2], [-1, 3]] as const) {
        layer.rect(x + dx, y + dy, x + dx + 1, y + dy + 1, '#e8302a')
      }
    }, SNOWLIGHT)
  }
  prop(grid, (layer) => {
    for (let row = 0; row < 3; row++) {
      for (let index = 0; index < 5 - row; index++) {
        const [cx, cy] = [252 + index * 7 + row * 3.5, 208 - row * 6]
        layer.ellipse(cx, cy, 3.5, 3, (x, y) => (Math.hypot(x - cx, y - cy) < 1.5 ? '#c89a60' : Math.hypot(x - cx, y - cy) < 2.5 ? '#a87a44' : '#5a3a20'))
      }
    }
    layer.ellipse(266, 194, 14, 2, '#eef2f6')
  }, SNOWLIGHT)
  for (const x of [144, 256]) {
    prop(grid, (layer) => {
      layer.rect(x - 1, 192, x + 1, 236, (px) => (px === x - 1 ? '#4a4048' : '#2a2420'))
      layer.rect(x - 4, 182, x + 4, 192, (px, py) => (px === x - 4 || px === x + 4 || py === 182 || py === 192 ? '#3a3028' : py < 186 ? '#fff0b0' : '#ffcf6a'))
      layer.polygon([[x - 6, 182], [x, 176], [x + 6, 182]], '#3a3028')
      layer.rect(x - 5, 175, x + 5, 176, '#eef2f6')
    }, SNOWLIGHT)
  }

  // ── The well in the corner: a ring of stone, a snow cap, a timber frame with a bucket on its rope ──
  prop(grid, (layer) => {
    layer.ellipse(340, 250, 28, 12, (x, y) => ((Math.floor(x / 7) + Math.floor(y / 5)) % 2 === 0 ? '#6a6c74' : '#5a5c64'))
    layer.rect(312, 240, 368, 254, (x, y) => (y % 6 === 5 || (x + Math.floor(y / 6) * 4) % 9 === 0 ? '#3a3c44' : x < 320 ? '#7a7c84' : x > 360 ? '#4a4c54' : '#62646c'))
    layer.ellipse(340, 240, 28, 8, '#eef2f6')
    layer.ellipse(340, 240, 19, 5, '#12141a')
    for (const x of [316, 364]) {
      layer.rect(x - 2, 202, x + 2, 240, (px) => (px < x ? '#6a4a2e' : '#4a3020'))
    }
    layer.rect(312, 200, 368, 204, (_x, y) => (y === 200 ? '#eef2f6' : '#5a3a20'))
    layer.line(340, 204, 340, 222, '#a89070')
    layer.rect(335, 222, 345, 230, (x) => (x === 335 || x === 345 ? '#3a3a42' : '#6a4a2e'))
  }, SNOWLIGHT)

  // ── Braziers in the snow either side of the path; their flames are drawn over the scene so they can dance ──
  for (const x of [132, 268]) {
    prop(grid, (layer) => {
      layer.polygon([[x - 8, 240], [x + 8, 240], [x + 5, 248], [x - 5, 248]], (px) => (px < x - 3 ? '#5a5258' : px > x + 3 ? '#2a2428' : '#3a3036'))
      layer.rect(x - 8, 239, x + 8, 240, (px) => (px % 2 ? '#ff9a3a' : '#c84a1a'))
      for (const dx of [-5, 0, 5]) {
        layer.line(x + dx * 0.6, 248, x + dx * 1.2, 262, '#2a2428')
      }
    }, SNOWLIGHT)
    grid.ellipse(x, 266, 14, 4, (px, py) => {
      const cell = grid.get(px, py)
      return cell ? mix(cell, '#e8a060', 0.25) : null
    })
  }
  return grid
}

// ── The shells of houses on the way into the Cinder Fen ─────────────────────

export function paintBurnedVillage(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  const [sunX, sunY] = [280, 92]
  const SMOKELIGHT: PropLight = { top: '#c8987a', side: '#e8a060' }
  // ── A sky choked with smoke, a sullen sun burning through it ──
  grid.rect(0, 0, width - 1, 184, smoothBands([[0, '#221e22'], [50, '#3a302e'], [100, '#5a4436'], [150, '#7a5a44'], [184, '#a0704a']]))
  grid.ellipse(sunX, sunY, 48, 48, (x, y) => {
    const fade = 1 - Math.hypot(x - sunX, y - sunY) / 48
    return fade * 0.8 > bayer(x, y) ? mix(grid.get(x, y) ?? '#5a4436', '#e8a878', fade * 0.45) : null
  })
  grid.ellipse(sunX, sunY, 20, 20, (x, y) => (Math.hypot(x - sunX, y - sunY) > 16 ? '#e0b088' : '#f4d0a8'))
  for (const [y, x0, length] of [[60, 0, 220], [84, 180, 220], [112, 40, 200], [138, 220, 180]] as const) {
    // Smoke drifting across in long, soft bands, dimming the sun as it passes.
    grid.rect(x0, y, x0 + length, y + 10, (x, py) => (bayer(x, py) < 0.5 - Math.abs(py - y - 5) * 0.08 ? mix(grid.get(x, py) ?? '#5a4436', '#2a2428', 0.35) : null))
  }

  // ── Far off, more ruins and dead trees, faint through the ash ──
  for (const [x, top] of [[30, 136], [116, 148], [212, 140], [338, 132]] as const) {
    grid.polygon([[x, 184], [x + 12, top], [x + 26, top + 16], [x + 40, top + 6], [x + 54, 184]], '#4a3a36')
  }
  for (const x of [72, 172, 312]) {
    grid.line(x, 184, x - 2, 140, '#3a2e2c')
    grid.line(x - 1, 160, x - 10, 148, '#3a2e2c')
    grid.line(x - 1, 152, x + 8, 142, '#3a2e2c')
  }

  // ── Black water lying in the low ground, holding the sun's smear ──
  grid.rect(0, 180, width - 1, 214, (x, y) => {
    const glint = Math.abs(x - sunX) < 14 - (y - 180) * 0.2 && Math.sin(y * 1.6 + x / 5) > 0.3
    return glint ? '#a87a58' : hash(x, y) < 0.04 ? '#3a2e2c' : '#16141a'
  })

  // ── The burned shells of three houses: charred walls, roof beams fallen in, one window still glowing ──
  const shell = (left: number, right: number, top: number, peak: number, ember: 'left' | 'right' | null) =>
    prop(grid, (layer) => {
      const middle = (left + right) / 2
      layer.rect(left, top, right, 216, (x, y) => {
        // Wattle and timber, burned black, the odd plank still holding its grain.
        if ((x - left) % 9 === 0) {
          return '#120e10'
        }
        return hash(x, y) < 0.08 ? '#3e2a22' : (x + y) % 5 === 0 ? '#1a1518' : '#262022'
      })
      // A ragged top where the wall burned away, and the gable still standing at one end.
      for (let x = left; x <= right; x++) {
        const bite = Math.round(hash(x, top) * 8)
        for (let y = top; y < top + bite; y++) {
          layer.clear(x, y)
        }
      }
      layer.polygon([[left, top + 4], [middle - 4, peak], [middle + 2, peak + 4], [middle - 6, top + 10], [left, top + 14]], '#1a1518')
      for (const [x0, x1, drop] of [[middle - 26, middle + 14, 8], [middle - 12, middle + 30, 16]]) {
        layer.line(x0, top - 2, x1, peak + drop, '#0a080a')
        layer.line(x0, top - 1, x1, peak + drop + 1, '#2a2022')
      }
      layer.rect(middle - 8, top + 30, middle + 8, 216, '#050406')
      for (const side of ['left', 'right'] as const) {
        const x = side === 'left' ? left + 8 : right - 22
        layer.rect(x, top + 20, x + 14, top + 36, side === ember ? '#ffb03a' : '#050406')
        if (side === ember) {
          layer.rect(x + 6, top + 20, x + 7, top + 36, '#1a1518')
          layer.rect(x, top + 27, x + 14, top + 28, '#1a1518')
        }
      }
    }, SMOKELIGHT)
  // Of forty-four huts, one still stands, gutted.
  shell(176, 240, 148, 124, null)

  // ── The rest burned to the ground: a stone chimney standing alone, stubs of wall, charred posts, rubble ──
  /** A heap of rubble: charred timbers and ash, planks sticking out at angles, embers glowing deep inside. */
  const rubble = (cx: number, cy: number, rx: number, ry: number) =>
    prop(grid, (layer) => {
      layer.ellipse(cx, cy, rx, ry, (x, y) => {
        if (y > cy + 2) {
          return null
        }
        const chunk = hash(Math.floor(x / 3), Math.floor(y / 2))
        return chunk < 0.06 ? '#e2602a' : chunk < 0.1 ? '#7e7670' : chunk > 0.8 ? '#120e10' : y < cy - ry * 0.5 ? '#3a302e' : '#262022'
      })
      for (const [x0, y0, x1, y1] of [[cx - rx * 0.6, cy, cx - rx * 0.2, cy - ry * 1.6], [cx + rx * 0.1, cy - 2, cx + rx * 0.7, cy - ry * 1.3], [cx - rx * 0.9, cy - 2, cx + rx * 0.3, cy - ry * 0.9]]) {
        layer.line(x0, y0, x1, y1, '#1a1214')
        layer.line(x0 + 1, y0, x1 + 1, y1, '#3a2a22')
      }
    }, SMOKELIGHT)
  // The left house: only its stone chimney still standing, over the heap that was the rest of it.
  prop(grid, (layer) => {
    layer.rect(112, 116, 128, 216, (x, y) => (y % 7 === 6 || (x + Math.floor(y / 7) * 5) % 9 === 0 ? '#2e2a2a' : x < 116 ? '#7a7068' : x > 124 ? '#3e3836' : '#5a524e'))
    layer.rect(110, 112, 130, 116, '#4a4440')
    layer.rect(114, 190, 126, 206, '#0a0808')
    for (const [x, top] of [[96, 172], [146, 184]] as const) {
      layer.rect(x, top, x + 3, 216, (px, py) => (py < top + 4 && hash(px, py) < 0.5 ? null : px === x ? '#3a2a22' : '#14100e'))
    }
  }, SMOKELIGHT)
  rubble(124, 214, 40, 12)
  // The right house: a stub of wall, its corner posts burned to points, a broken piece of the gable lying across it.
  prop(grid, (layer) => {
    layer.rect(262, 186, 326, 216, (x, y) => {
      if (y < 186 + hash(x, 186) * 18) {
        return null
      }
      return (x - 262) % 9 === 0 ? '#120e10' : hash(x, y) < 0.08 ? '#3e2a22' : '#262022'
    })
    for (const [x, top] of [[262, 150], [324, 162], [292, 176]] as const) {
      layer.polygon([[x, 216], [x, top + 6], [x + 2, top], [x + 4, top + 8], [x + 4, 216]], (px) => (px === x ? '#3a2a22' : '#14100e'))
    }
    layer.polygon([[270, 178], [300, 160], [304, 164], [276, 184]], '#1a1518')
    layer.line(270, 179, 300, 161, '#3a2a22')
  }, SMOKELIGHT)
  rubble(296, 216, 34, 9)
  // Fallen beams lying in the ash between the ruins.
  for (const [x0, y0, x1, y1] of [[150, 224, 182, 214], [238, 220, 262, 230]] as const) {
    grid.line(x0, y0, x1, y1, '#1a1214')
    grid.line(x0, y0 + 1, x1, y1 + 1, '#3a2a22')
    grid.set(x1, y1, '#e2602a')
  }

  // ── The one door that survived the fire, its blue paint faded and blistered, a lantern still on its post ──
  prop(grid, (layer) => {
    layer.rect(180, 184, 192, 208, (x, y) => (x === 186 || y === 184 ? '#2a2e38' : hash(x, y) < 0.15 ? '#2e3440' : '#3e4656'))
    layer.rect(190, 196, 191, 197, '#8a7a5a')
    layer.rect(224, 168, 225, 208, '#2a2220')
    layer.rect(220, 164, 228, 168, '#3a3028')
    layer.rect(221, 169, 227, 176, (x) => (x === 221 || x === 227 ? '#3a3028' : '#ffcf6a'))
  }, SMOKELIGHT)

  // ── Ash over everything: grey drifts, the odd ember still glowing, footprints walking through ──
  grid.rect(0, 208, width - 1, height - 1, (x, y) => {
    const base = y < 252 ? '#6e6660' : y < 284 ? '#5a524e' : '#46403e'
    const drift = hash(Math.floor(x / 3), Math.floor(y / 2))
    if (drift > 0.985) {
      return hash(y, x) < 0.5 ? '#e2803a' : '#ffb03a'
    }
    return drift < 0.1 ? '#7e7670' : drift > 0.93 ? shade(base, -0.1) : base
  })
  grid.rect(0, 206, width - 1, 212, (x, y) => (bayer(x, y) < 0.45 ? '#4a4240' : null))
  for (let step = 0; step < 12; step++) {
    const [x, y] = [196 + (step % 2) * 10 - step * 2, 300 - step * 8]
    grid.ellipse(x, y, 2.5, 1.2, '#2e2a2a')
  }
  for (const [x, top] of [[86, 248], [92, 240], [98, 252], [308, 244], [316, 236], [322, 250]] as const) {
    grid.line(x, 280, x + 3, top, '#141014')
  }

  // ── A small shrine for the lost: a standing stone, a row of candles, pale flowers left at its foot ──
  prop(grid, (layer) => {
    layer.rect(192, 224, 212, 248, (x, y) => (hash(x, y) < 0.08 ? '#5a5450' : x < 198 ? '#9a948e' : x > 208 ? '#5a5450' : '#7a7470'))
    layer.rect(190, 222, 214, 224, '#a8a29c')
    layer.line(196, 232, 208, 232, '#4a4440')
    layer.line(202, 228, 202, 238, '#4a4440')
  }, SMOKELIGHT)
  for (const x of [186, 194, 210, 218]) {
    grid.rect(x, 248, x + 1, 255, '#f0e8d8')
    grid.set(x, 247, '#3a3030')
  }
  for (const x of [182, 198, 204, 222]) {
    grid.rect(x, 258, x + 2, 259, '#d8d4cc')
    grid.set(x + 1, 257, '#f0ece4')
    grid.line(x + 1, 260, x + 1, 262, '#3a4434')
  }

  // ── Outside one of the shells, a child's doll, burned down to its wire ──
  prop(grid, (layer) => {
    // A little rag doll slumped in the ash: cloth legs out in front, a faded red dress scorched black at the hem.
    for (const x of [287, 294]) {
      layer.rect(x, 276, x + 3, 282, (_px, py) => (py > 280 ? '#5a3a2a' : '#c8a888'))
    }
    layer.polygon([[285, 266], [297, 266], [300, 278], [282, 278]], (x, y) => (y > 275 || hash(x, y) < 0.15 ? '#2a1a18' : x < 289 ? '#b8584a' : '#9a4038'))
    layer.rect(286, 268, 296, 268, '#e8d8c0')
    // One arm still cloth; the other burned away to its bare wire.
    layer.rect(281, 268, 284, 274, (_x, y) => (y > 272 ? '#d8b898' : '#b8584a'))
    layer.line(298, 268, 303, 272, '#8a8890')
    layer.line(303, 272, 302, 276, '#8a8890')
    // A round cloth head: yarn hair singed dark, one button eye, the other lost, a stitched smile.
    layer.ellipse(291, 260, 6, 6, (x) => (x < 289 ? '#e8d0b0' : '#c8a888'))
    for (const [x, y] of [[286, 255], [288, 253], [291, 252], [294, 253], [296, 255], [285, 258], [297, 258]] as const) {
      layer.rect(x, y, x + 1, y + 1, hash(x, y) < 0.5 ? '#6a3a24' : '#2a1a14')
    }
    layer.rect(288, 259, 289, 260, '#1a1214')
    layer.set(293, 260, '#8a7060')
    layer.line(288, 263, 290, 264, '#7a4a3a')
    layer.line(290, 264, 293, 263, '#7a4a3a')
  }, SMOKELIGHT)
  return grid
}

// ── A hill above the camp at night, the lights of town far off on the horizon ─

/** An ordered-dither threshold for a pixel, 0 to 1: lets two colours blend smoothly in a pattern, with no hard line. */
function bayer(x: number, y: number): number {
  const matrix = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
  return (matrix[(y % 4) * 4 + (x % 4)] + 0.5) / 16
}

/** A colour from a smooth gradient of stops, dithered between neighbouring stops so it never bands. */
function smoothBands(stops: readonly (readonly [number, string])[]): (x: number, y: number) => string {
  return (x, y) => {
    let index = 0
    while (index < stops.length - 2 && y >= stops[index + 1][0]) {
      index++
    }
    const [[from, a], [to, b]] = [stops[index], stops[index + 1]]
    const t = Math.min(1, Math.max(0, (y - from) / (to - from)))
    // Mix halfway in steps of a quarter, then dither between the two nearest steps.
    const step = t * 4
    const low = Math.floor(step)
    return mix(a, b, (low + (step - low > bayer(x, y) ? 1 : 0)) / 4)
  }
}

/** A tapering stroke, for a trunk or a branch: wide at its root, thin at its tip, lit on the side facing the moon. */
function taper(layer: PixelGrid, from: P2, to: P2, startWidth: number, endWidth: number, dark: string, lit: string): void {
  const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) * 2)
  for (let step = 0; step <= steps; step++) {
    const t = step / steps
    const [x, y] = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]
    const half = (startWidth + (endWidth - startWidth) * t) / 2
    for (let px = Math.round(x - half); px <= Math.round(x + half); px++) {
      layer.set(px, Math.round(y), px <= Math.round(x - half) + (half > 1.5 ? 1 : 0) ? lit : dark)
    }
  }
}

type P2 = readonly [number, number]

export function paintMothHill(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  const MOONLIGHT: PropLight = { top: '#c8d4f4', side: '#9aa8d8' }
  // Everything that matters sits inside the middle of the scene, the part the story's camera shows.
  const [moonX, moonY] = [108, 84]
  // ── One smooth night sky, deepest overhead, softening to a hazy violet at the horizon ──
  grid.rect(0, 0, width - 1, 220, smoothBands([[0, '#05060f'], [50, '#0b0e26'], [100, '#141a40'], [140, '#222656'], [176, '#34305e'], [220, '#46406c']]))
  // The moon's halo, then the galaxy: a soft band whose edges fade out, dust lanes winding through it.
  grid.ellipse(moonX, moonY, 46, 46, (x, y) => {
    const fade = 1 - Math.hypot(x - moonX, y - moonY) / 46
    return fade * 0.5 > bayer(x, y) * 0.9 ? mix(grid.get(x, y) ?? '#0b0e26', '#3a4680', fade * 0.5) : null
  })
  grid.rect(0, 0, width - 1, 140, (x, y) => {
    const centre = 108 - x * 0.27
    const distance = Math.abs(y - centre) / 26
    if (distance > 1) {
      return null
    }
    const lane = Math.abs(Math.sin(x / 29 + y / 19 + Math.sin(x / 11) * 0.7)) < 0.16
    const strength = (1 - distance) * (lane ? 0.15 : 0.55)
    return strength > bayer(x, y) ? mix(grid.get(x, y) ?? '#0b0e26', hash(x, y) < 0.3 ? '#8a80c0' : '#4a4c8a', 0.35) : null
  })
  for (const [x, y, rx, ry, color] of [[150, 64, 40, 10, '#6a4a8a'], [250, 40, 34, 9, '#4a5a9a'], [200, 54, 24, 7, '#7a4a7a']] as const) {
    grid.ellipse(x, y, rx, ry, (px, py) => {
      const fade = 1 - Math.hypot((px - x) / rx, (py - y) / ry)
      return fade * 0.7 > bayer(px, py) ? mix(grid.get(px, py) ?? '#0b0e26', color, 0.35) : null
    })
  }
  for (let index = 0; index < 300; index++) {
    const [x, y] = [(index * 122 + (index % 7) * 3) % width, (index * 46 + (index % 5) * 5) % 160]
    if (Math.hypot(x - moonX, y - moonY) > 20) {
      grid.set(x, y, index % 9 === 0 ? '#ffffff' : index % 3 === 0 ? '#c8c8e8' : '#6a70a8')
    }
  }
  for (const [x, y] of [[212, 18], [332, 30], [140, 96], [30, 120]] as const) {
    grid.set(x, y, '#ffffff')
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      grid.set(x + dx, y + dy, '#9aa4d8')
    }
  }
  // A thin crescent moon, the scene's one light.
  grid.ellipse(moonX, moonY, 11, 11, (x, y) => (Math.hypot(x - moonX - 4, y - moonY + 2) < 10 ? null : x < moonX - 6 ? '#fffaf0' : '#e8e4f8'))

  // ── Rolling ridges, each farther one paler and bluer with the haze, each lit along its crest by the moon ──
  const ridge = (base: number, scale: number, phase: number) => (x: number) => base - Math.sin(x / (38 * scale) + phase) * 9 * scale - Math.sin(x / (15 * scale) + phase * 2) * 3 * scale
  const layers = [
    { top: ridge(170, 1, 0.4), color: '#2a2a50', rim: '#4a4a78' },
    { top: ridge(194, 1.3, 2.1), color: '#1a1e3a', rim: '#3a4068' },
    { top: ridge(222, 1.6, 4.0), color: '#141c2c', rim: '#34485a' },
  ]
  for (const [depth, { top, color, rim }] of layers.entries()) {
    grid.rect(0, 120, width - 1, height - 1, (x, y) => {
      const crest = Math.round(top(x))
      if (y < crest) {
        return null
      }
      // The crest catches the moonlight on its slopes facing left; below it the ridge darkens into the next mist.
      if (y - crest < 2 && top(x - 2) > top(x)) {
        return rim
      }
      const haze = depth < 2 && y - crest > 10 ? Math.min(1, (y - crest - 10) / 20) : 0
      return haze * 0.5 > bayer(x, y) ? mix(color, '#2c3058', 0.5) : color
    })
    if (depth === 0) {
      // The town on the far ridge: rooftops in silhouette, lit windows, the church spire, and its too-bright glow.
      for (const [x, w, h] of [[214, 10, 8], [226, 8, 10], [238, 12, 7], [262, 10, 9], [274, 8, 6], [284, 12, 8], [296, 8, 6]] as const) {
        const ground = Math.round(top(x + w / 2)) + 2
        grid.rect(x, ground - h, x + w, ground, '#1e1a36')
        grid.polygon([[x - 1, ground - h], [x + w / 2, ground - h - 4], [x + w + 1, ground - h]], '#1e1a36')
        grid.rect(x + 2, ground - Math.floor(h / 2) - 1, x + 3, ground - Math.floor(h / 2), '#ffd27a')
        if (w > 9) {
          grid.rect(x + w - 4, ground - Math.floor(h / 2), x + w - 3, ground - Math.floor(h / 2) + 1, '#ffb456')
        }
      }
      const spireGround = Math.round(top(251)) + 2
      grid.rect(248, spireGround - 28, 254, spireGround, '#1e1a36')
      grid.polygon([[247, spireGround - 28], [251, spireGround - 42], [255, spireGround - 28]], '#1e1a36')
      grid.rect(250, spireGround - 22, 252, spireGround - 18, '#ffd27a')
      grid.ellipse(256, Math.round(top(256)) - 4, 62, 18, (x, y) => {
        const cell = grid.get(x, y)
        const fade = 1 - Math.hypot((x - 256) / 62, (y - top(256) + 4) / 18)
        return cell && fade * 0.55 > bayer(x, y) ? mix(cell, '#c88a5a', 0.3) : null
      })
    }
    if (depth === 1) {
      // Your camp in the valley: tents on the slope, two small red fires.
      for (const [x, size] of [[100, 10], [132, 8], [164, 10], [196, 8]] as const) {
        const ground = Math.round(top(x)) + 6
        grid.polygon([[x - size, ground], [x, ground - size], [x + size, ground]], (px) => (px < x ? '#3a4460' : '#222a40'))
        grid.line(x, ground - size, x, ground, '#141824')
      }
      for (const x of [148, 182]) {
        const ground = Math.round(top(x)) + 6
        grid.rect(x, ground - 1, x + 2, ground, '#e2803a')
        grid.set(x + 1, ground - 2, '#ffd27a')
      }
    }
  }

  // ── The hilltop you stand on: grass all over it, finer toward the crest, swaying blades at your feet ──
  const hill = (x: number) => 230 - Math.sin(x / 70 + 0.3) * 10 - Math.sin(x / 23) * 3
  grid.rect(0, 200, width - 1, height - 1, (x, y) => {
    const crest = Math.round(hill(x))
    if (y < crest) {
      return null
    }
    if (y - crest < 2) {
      return x < 220 ? '#5a7a88' : '#3e5868'
    }
    // Light falls from the moon on the left, so the hill darkens toward the right and toward the viewer.
    const shadow = Math.min(1, (x / width) * 0.6 + ((y - crest) / 70) * 0.5)
    const base = shadow > 0.66 ? '#12202a' : shadow > 0.33 ? '#18283a' : '#1e3240'
    const blade = hash(x, Math.floor(y / 3)) < 0.18 - (y - crest) * 0.001
    return blade ? (shadow < 0.4 ? '#3a5a68' : '#2a4452') : base
  })
  for (let x = 0; x < width; x += 2) {
    const tall = 8 + ((x * 11) % 16)
    const lean = ((x * 7) % 5) - 2
    grid.line(x, height - 1, x + lean, height - 1 - tall, x < 160 ? (x % 3 ? '#4a7080' : '#6a94a0') : x % 3 ? '#2e4a58' : '#4a6a78')
  }
  for (const [x, dy] of [[160, 14], [150, 40], [192, 18], [236, 26], [264, 38], [176, 52], [224, 56]] as const) {
    const y = Math.round(hill(x)) + dy
    grid.line(x, y + 2, x, y + 8, '#2e4a54')
    grid.rect(x - 2, y, x + 2, y + 1, '#a8c8ff')
    grid.rect(x - 1, y - 1, x + 1, y - 1, '#d8e8ff')
    grid.set(x, y, '#ffffff')
  }

  // ── A standing stone, lichened, moonlit on its left, with runes glowing blue, casting its shadow on the grass ──
  grid.polygon([[126, 242], [182, 246], [188, 254], [126, 256]], (x, y) => {
    // The shadow softens as it stretches away from the stone.
    const fade = 1 - (x - 126) / 64
    return fade * 0.9 > bayer(x, y) ? mix(grid.get(x, y) ?? '#18283a', '#060a10', 0.45) : null
  })
  prop(grid, (layer) => {
    layer.polygon([[100, 250], [102, 196], [106, 178], [118, 166], [128, 172], [132, 190], [134, 250]], (x, y) => {
      if (hash(x, y) < 0.06) {
        return '#6a8a6a'
      }
      const lit = (x - 100) / 34
      return lit < 0.3 ? '#8a98b4' : lit < 0.65 ? '#5e6c88' : '#363e54'
    })
    layer.line(108, 204, 126, 192, '#9ae4d0')
    layer.line(108, 205, 126, 193, '#4a8a80')
    layer.line(122, 220, 128, 240, '#262c3c')
    for (const [x, y] of [[112, 192], [116, 200], [110, 208], [118, 216]] as const) {
      layer.rect(x, y, x + 2, y, '#7ad8ff')
      layer.rect(x + 1, y + 1, x + 1, y + 3, '#7ad8ff')
      layer.set(x + 2, y + 3, '#c8f0ff')
    }
  }, MOONLIGHT)

  // ── A twisted tree: a gnarled trunk tapering into branches that reach toward the town, black against the stars ──
  prop(grid, (layer) => {
    const [dark, lit] = ['#0c0e1c', '#2a3048']
    taper(layer, [304, 244], [300, 200], 12, 8, dark, lit)
    taper(layer, [300, 200], [308, 168], 8, 5, dark, lit)
    for (const [from, to, start, end] of [
      [[302, 196], [270, 164], 5, 2],
      [[270, 164], [252, 152], 2, 1],
      [[270, 164], [264, 144], 2, 1],
      [[307, 172], [338, 140], 4, 2],
      [[338, 140], [346, 122], 2, 1],
      [[338, 140], [350, 146], 2, 1],
      [[308, 168], [302, 130], 4, 2],
      [[302, 130], [310, 110], 2, 1],
      [[302, 130], [290, 118], 2, 1],
    ] as const) {
      taper(layer, from, to, start, end, dark, lit)
    }
    // Roots gripping the hill.
    taper(layer, [298, 240], [282, 248], 4, 1, dark, lit)
    taper(layer, [310, 240], [326, 246], 4, 1, dark, lit)
  }, MOONLIGHT)
  return grid
}

/** The lights of town on the horizon, for the slow pulse drawn over them. */
export const TOWN_LIGHTS: readonly Point[] = [[116, 84], [126, 82], [140, 84]]

// ── The war circle on the steppe: drums, torches, and Gorrak's riders ─────────

export function paintWarCircle(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  const HORIZON = 148
  const [sunX, sunY] = [200, 144]
  const RIDER = '#14080c'
  // ── A sunset sky, one smooth blend from dusk overhead to fire at the horizon ──
  grid.rect(0, 0, width - 1, HORIZON, smoothBands([[0, '#1a1230'], [36, '#2e1638'], [70, '#5a1e38'], [100, '#8e2a30'], [124, '#c8482a'], [148, '#f0963a']]))
  // Thin streaks of cloud, lit gold from underneath by the sun.
  for (const [y, x0, length] of [[40, 30, 150], [58, 220, 160], [84, 60, 120], [100, 250, 130], [116, 10, 110]] as const) {
    for (let x = x0; x < x0 + length; x++) {
      const thick = Math.round(2 + Math.sin(((x - x0) / length) * Math.PI) * 2)
      for (let row = 0; row < thick; row++) {
        if (hash(x, y + row) < 0.85) {
          grid.set(x, y + row, row === thick - 1 ? mix('#ffb060', '#8e2a30', y / 200) : mix('#6a2a40', '#3a1a30', 1 - y / 140))
        }
      }
    }
  }
  // The sun, huge and low, its glow spreading across the sky.
  grid.ellipse(sunX, sunY, 64, 64, (x, y) => {
    const fade = 1 - Math.hypot(x - sunX, y - sunY) / 64
    return y <= HORIZON && fade * 0.8 > bayer(x, y) ? mix(grid.get(x, y) ?? '#c8482a', '#ffb050', fade * 0.5) : null
  })
  grid.ellipse(sunX, sunY, 40, 40, (x, y) => (y > HORIZON ? null : Math.hypot(x - sunX, y - sunY) > 35 ? '#ffc25a' : '#ffe08a'))
  for (const y of [128, 136, 142]) {
    grid.rect(sunX - 40, y, sunX + 40, y + 1, (x) => (Math.hypot(x - sunX, y - sunY) < 40 ? '#f0963a' : null))
  }

  // ── The far steppe, a dark line of grass against the light ──
  grid.rect(0, HORIZON - 4, width - 1, 200, (x, y) => {
    const crest = HORIZON - 2 + Math.round(Math.sin(x / 17) * 1.5)
    if (y < crest) {
      return null
    }
    return y < crest + 2 && Math.abs(x - sunX) < 90 ? '#6a2a24' : '#2a1218'
  })
  for (let x = 0; x < width; x += 3) {
    grid.line(x, HORIZON - 1, x + ((x % 5) - 2), HORIZON - 4 - (x % 4), '#2a1218')
  }

  // ── The horde, mounted, ringing the fight: riders in silhouette against the sunset, rim-lit gold ──
  prop(grid, (layer) => {
    for (let index = 0; index < 13; index++) {
      const x = 6 + index * 30 + ((index * 7) % 9)
      const ground = 176 + ((index * 5) % 7)
      // The horse: a barrel, an arched neck, a head bowed or raised, four legs, and a swishing tail.
      layer.ellipse(x + 12, ground - 14, 13, 6, RIDER)
      layer.polygon([[x + 20, ground - 18], [x + 26, ground - 30], [x + 31, ground - 28], [x + 26, ground - 14]], RIDER)
      layer.polygon([[x + 26, ground - 32], [x + 34, ground - 28 + (index % 2) * 4], [x + 33, ground - 24 + (index % 2) * 4], [x + 25, ground - 27]], RIDER)
      layer.polygon([[x + 26, ground - 33], [x + 27, ground - 36], [x + 28, ground - 32]], RIDER)
      for (const [legX, lean] of [[x + 3, -1], [x + 7, 1], [x + 17, -1], [x + 21, 1]] as const) {
        layer.line(legX, ground - 10, legX + lean, ground, RIDER)
        layer.line(legX + 1, ground - 10, legX + 1 + lean, ground, RIDER)
      }
      layer.polygon([[x, ground - 18], [x - 5, ground - 10], [x - 3, ground - 6], [x + 1, ground - 14]], RIDER)
      // The rider: a body, a head with a topknot, and a spear raised with a red pennant on some.
      layer.rect(x + 9, ground - 32, x + 15, ground - 18, RIDER)
      layer.ellipse(x + 12, ground - 35, 3, 3, RIDER)
      layer.rect(x + 12, ground - 41, x + 13, ground - 38, RIDER)
      layer.line(x + 8, ground - 24, x + 4, ground - 66, RIDER)
      layer.line(x + 9, ground - 24, x + 5, ground - 66, RIDER)
      layer.polygon([[x + 3, ground - 66], [x + 4, ground - 72], [x + 6, ground - 66]], '#3a2a2a')
      if (index % 2) {
        layer.polygon([[x + 5, ground - 64], [x - 9, ground - 60], [x + 4, ground - 56]], '#a8281e')
      }
    }
  }, { top: '#ffb050', side: '#f07a2a' })

  // ── The circle: bare red earth trampled flat, hoofprints round its rim, dust, darker toward the edges ──
  grid.rect(0, 196, width - 1, height - 1, (x, y) => {
    const ring = Math.hypot((x - 200) / 184, (y - 256) / 52)
    const base = ring < 1 ? (ring < 0.7 ? '#a24e2c' : '#94442a') : y > 260 ? '#5a2414' : '#6e2c1a'
    if (hash(x, y) < 0.06) {
      return shade(base, 0.08)
    }
    // Hoofprints pressed into the earth round the edge of the ring.
    if (Math.abs(ring - 0.95) < 0.04 && hash(Math.floor(x / 4), Math.floor(y / 3)) < 0.3) {
      return shade(base, -0.18)
    }
    return base
  })
  grid.rect(0, 196, width - 1, 206, (x, y) => (bayer(x, y) < 0.5 - (y - 196) * 0.05 ? '#c8683a' : null))
  // The sun's light raking across the ring toward you.
  grid.polygon([[160, 196], [240, 196], [300, height], [100, height]], (x, y) => {
    const cell = grid.get(x, y)
    return cell && bayer(x, y) < 0.35 ? mix(cell, '#e8904a', 0.25) : null
  })

  // ── Tribal banners on poles round the ring, bunting strung between them ──
  for (let x = 116; x <= 284; x++) {
    const y = 152 + Math.round(6 * Math.sin(((x - 116) / 42) * Math.PI) ** 2)
    grid.set(x, y, '#3a2a1e')
    if (x % 8 === 0) {
      grid.polygon([[x, y + 1], [x + 4, y + 1], [x + 2, y + 6]], ['#e8c040', '#c8302a', '#2a6aaa', '#f4ecd0'][(x / 8) % 4])
    }
  }
  for (const [x, color] of [[116, '#2a6aaa'], [160, '#e8c040'], [240, '#3a8a4a'], [284, '#c8302a']] as const) {
    prop(grid, (layer) => {
      layer.rect(x, 146, x + 1, 202, (px) => (px === x ? '#5a3a24' : '#2a1a10'))
      layer.rect(x + 2, 148, x + 14, 168, (px, py) => ((px + py) % 9 === 0 ? shade(color, -0.2) : px < x + 5 ? shade(color, 0.12) : color))
      layer.polygon([[x + 2, 168], [x + 8, 176], [x + 14, 168]], color)
      // A white skull-and-axes badge, Gorrak's mark, on each.
      layer.ellipse(x + 8, 156, 3, 3, '#f4ecd0')
      layer.rect(x + 7, 158, x + 9, 160, '#f4ecd0')
      layer.set(x + 7, 156, '#2a1a10')
      layer.set(x + 9, 156, '#2a1a10')
      layer.set(x + 8, 145, '#e8b33a')
    })
  }

  // ── Torch poles at the ring's edge; their flames are drawn over the scene so they can dance ──
  for (const x of [90, 314]) {
    prop(grid, (layer) => {
      layer.rect(x, 152, x + 2, 208, (px) => (px === x ? '#4a3220' : '#2a1a10'))
      layer.polygon([[x - 4, 150], [x + 6, 150], [x + 4, 156], [x - 2, 156]], '#3a2a1e')
    })
  }

  // ── War drums painted with red and white zigzags, laced with cord, round the ring ──
  for (const [x, y, size] of [[132, 224, 1.1], [268, 224, 1.1], [36, 220, 1.3], [364, 220, 1.3], [12, 276, 1.4], [388, 276, 1.4]] as const) {
    prop(grid, (layer) => {
      const [rx, deep] = [Math.round(14 * size), Math.round(16 * size)]
      layer.rect(x - rx, y, x + rx, y + deep, (px, py) => {
        const zig = (px - x + (py - y) * 2 + 60) % 8
        if ((px - x + rx) % 6 === 0 && py > y + 2 && py < y + deep - 2) {
          return '#d8c8a0'
        }
        return zig < 3 ? '#f4ecd0' : zig < 6 ? '#a8281e' : '#6a1a14'
      })
      layer.ellipse(x, y, rx, Math.round(5 * size), (px) => (px < x ? '#f4e8c8' : '#d8c8a0'))
      layer.ellipse(x, y + deep, rx, Math.round(4 * size), '#3a2212')
    })
  }

  // ── A broken axe and a dented helm, left from whoever fought here last ──
  prop(grid, (layer) => {
    layer.line(244, 268, 284, 248, '#4a3220')
    layer.line(244, 269, 284, 249, '#2a1a10')
    layer.polygon([[280, 236], [296, 240], [292, 260], [280, 256]], (x) => (x < 286 ? '#d4dce8' : '#8a96a6'))
    layer.line(286, 244, 290, 250, '#5a6474')
  })
  prop(grid, (layer) => {
    layer.ellipse(116, 272, 12, 10, (x, y) => (y > 274 ? null : x < 112 ? '#d4dce8' : x < 120 ? '#a8b4c4' : '#6c7888'))
    layer.rect(104, 274, 128, 276, '#5a6474')
    layer.polygon([[104, 266], [94, 252], [108, 262]], '#f4ecd8')
    layer.polygon([[128, 266], [138, 252], [124, 262]], '#e4dcc8')
    layer.line(110, 266, 118, 270, '#4a5262')
  })
  return grid
}

/** Where the torches burn around the war circle. */
export const WAR_TORCHES: readonly Point[] = [[45, 75], [157, 75]]

// ── The town's Harvest Fair at night: stalls, bunting, lanterns, a bonfire, and dancing ─

export function paintHarvestFair(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  // ── A clear night sky over the town, a thin moon, and the church's clock tower beyond the rooftops ──
  grid.rect(0, 0, width - 1, 192, bands([[0, '#0a0a20'], [40, '#0e1030'], [80, '#14183a'], [120, '#1c2246'], [156, '#262a52']]))
  for (let index = 0; index < 160; index++) {
    const x = (index * 97 + 13) % width
    const y = (index * 41 + index * index) % 110
    grid.set(x, y, index % 7 === 0 ? '#fff4d8' : index % 3 === 0 ? '#8a8ab4' : '#4a4a72')
  }
  grid.ellipse(330, 40, 10, 10, (x, y) => (Math.hypot(x - 334, y - 37) < 9 ? null : '#f0e8cc'))
  grid.polygon([[0, 150], [40, 140], [90, 146], [150, 134], [250, 140], [320, 130], [400, 142], [400, 192], [0, 192]], (x, y) => ((x + y) % 7 === 0 ? '#1a1c34' : '#15172c'))
  // The clock tower, glimpsed in the gap between the houses.
  grid.rect(186, 70, 214, 192, (x, y) => ((y - 70) % 8 === 7 || (x + Math.floor((y - 70) / 8) * 5) % 10 === 0 ? '#1a1828' : x < 190 ? '#2e2c42' : '#26243a'))
  grid.polygon([[182, 70], [200, 40], [218, 70]], (x) => (x < 200 ? '#2a2a46' : '#1e1e36'))
  grid.rect(199, 30, 200, 40, '#3a3448')
  grid.ellipse(200, 86, 7, 7, (x, y) => (Math.hypot(x - 200, y - 86) > 6 ? '#8a7a4a' : '#f4e4b0'))
  grid.line(200, 86, 200, 81, '#3a2a1a')
  grid.line(200, 86, 203, 86, '#3a2a1a')
  for (let y = 104; y < 186; y += 18) {
    grid.rect(197, y, 202, y + 8, '#ffcf6a')
    grid.ellipse(199.5, y, 3, 2, (_x, py) => (py <= y ? '#ffcf6a' : null))
  }

  // ── Timber-framed houses round the square: plaster between dark beams, tiled roofs, chimneys, lit windows ──
  const house = (left: number, right: number, top: number, roof: string, plaster: string) => {
    grid.rect(left, top, right, 192, (x, y) => {
      const beam = (x - left) % 18 === 0 || x === right || (y - top) % 20 === 0
      const brace = Math.abs(((x - left) % 18) - ((y - top) % 20) * 0.9) < 1 && (y - top) % 40 < 20
      return beam || brace ? '#3a2a20' : (x + y) % 9 === 0 ? shade(plaster, -0.06) : x < left + 3 ? shade(plaster, 0.08) : plaster
    })
    const middle = (left + right) / 2
    grid.polygon([[left - 6, top], [middle, top - 28], [right + 6, top]], (x, y) => {
      const course = (y - (top - 28)) % 5 === 0
      const tile = (x + Math.floor(y / 5) * 3) % 6 === 0
      return course || tile ? shade(roof, -0.35) : x < middle ? roof : shade(roof, -0.22)
    })
    grid.rect(Math.round(right - 14), top - 30, Math.round(right - 8), top - 14, (x) => (x < right - 12 ? '#5a4a44' : '#3e3430'))
    grid.rect(Math.round(right - 15), top - 31, Math.round(right - 7), top - 30, '#2a2228')
    for (let x = left + 7; x < right - 12; x += 18) {
      // A window of four lit panes, with a box of flowers on the sill.
      grid.rect(x, top + 14, x + 8, top + 26, '#3a2a20')
      grid.rect(x + 1, top + 15, x + 7, top + 25, (px, py) => (px === x + 4 || py === top + 20 ? '#5a3a24' : py < top + 18 ? '#fff0b8' : '#ffcf6a'))
      grid.rect(x - 1, top + 27, x + 9, top + 29, '#6a4a2a')
      for (let fx = x; fx <= x + 8; fx += 2) {
        grid.set(fx, top + 26, ['#e85a6a', '#f4e05a', '#c88aff', '#ffffff'][Math.floor(fx / 2) % 4])
      }
    }
    // Garlands of autumn leaves hung along the eaves.
    for (let x = left; x <= right; x++) {
      const sag = Math.round(3 * Math.sin(((x - left) / (right - left)) * Math.PI * 2) ** 2)
      grid.set(x, top + 2 + sag, (x * 7) % 3 === 0 ? '#d8782a' : (x * 7) % 3 === 1 ? '#b8402a' : '#e8b03a')
    }
  }
  house(60, 124, 120, '#7a3a32', '#d8c8a8')
  house(124, 184, 104, '#4a4a6a', '#c8b898')
  house(216, 280, 112, '#6a5a32', '#d0c0a0')
  house(280, 344, 124, '#3a5a4a', '#c8bca0')
  for (const x of [20, 372]) {
    grid.rect(x - 20, 132, x + 24, 192, (px, py) => ((py - 132) % 20 === 0 || (px - x) % 18 === 0 ? '#2a2018' : '#4a3e34'))
    grid.polygon([[x - 26, 132], [x + 2, 110], [x + 30, 132]], '#3a2a2a')
  }

  // ── The square: cobbles in rows, each stone lit along its top, warmer toward the fire ──
  grid.rect(0, 192, width - 1, height - 1, (x, y) => {
    const rowHeight = 6 + Math.floor((y - 192) / 36)
    const row = Math.floor((y - 192) / rowHeight)
    const inRow = (y - 192) % rowHeight
    const stoneWidth = rowHeight + 4
    const across = (x + row * Math.floor(stoneWidth / 2)) % stoneWidth
    if (inRow === rowHeight - 1 || across === 0) {
      return '#3a2e26'
    }
    // Each cobble's corners are worn round.
    if ((across === 1 || across === stoneWidth - 1) && (inRow === 0 || inRow === rowHeight - 2)) {
      return '#4a3c30'
    }
    const tint = [0, -0.05, 0.04, -0.09][(Math.floor((x + row * 5) / stoneWidth) + row) % 4]
    const base = inRow === 0 ? '#8a7258' : across === stoneWidth - 1 ? '#5a4836' : '#705a44'
    return shade(base, tint)
  })

  // ── Stalls with striped, scalloped awnings: apples, ribbons, a ring-toss, and lanterns for sale ──
  outlined(grid, () => {
    const stalls = [[88, ['#c8302a', '#f4ecd0'], 'apples'], [144, ['#2a6aaa', '#f4ecd0'], 'ribbons'], [256, ['#3a8a4a', '#f4ecd0'], 'rings'], [304, ['#e88a3a', '#f4ecd0'], 'lanterns']] as const
    for (const [x, colors, goods] of stalls) {
      // Posts, a counter of planks, and the awning.
      for (const px of [x - 20, x + 19]) {
        grid.rect(px, 182, px + 1, 220, (cx) => (cx === px ? '#5a3a20' : '#3a2414'))
      }
      grid.rect(x - 18, 196, x + 18, 220, (px, py) => (py === 196 ? '#9a7044' : (py - 196) % 6 === 5 ? '#3a2414' : px < x - 14 ? '#7a5634' : '#6a4a2a'))
      grid.rect(x - 22, 172, x + 22, 182, (px, py) => {
        const stripe = colors[Math.floor((px - x + 22) / 6) % 2]
        return py === 172 ? shade(stripe, 0.15) : py > 179 ? shade(stripe, -0.18) : stripe
      })
      for (let sx = x - 22; sx < x + 22; sx += 6) {
        grid.ellipse(sx + 3, 182, 3, 3, (_px, py) => (py < 182 ? null : colors[Math.floor((sx - x + 22) / 6) % 2]))
      }
      if (goods === 'apples') {
        for (let ax = x - 14; ax <= x + 12; ax += 4) {
          grid.ellipse(ax + 1.5, 193, 2, 2, (px, py) => (px < ax + 1 && py < 193 ? '#ff7a6a' : '#c8302a'))
          grid.set(ax + 2, 190, '#4a2e16')
        }
      } else if (goods === 'ribbons') {
        for (let rx = x - 16; rx <= x + 16; rx += 4) {
          grid.rect(rx, 183, rx + 1, 194 - (rx % 3) * 2, ['#e85a6a', '#f4e05a', '#5ad0e0', '#c88aff', '#7ad070'][Math.floor(rx / 4) % 5])
        }
      } else if (goods === 'rings') {
        for (let rx = x - 12; rx <= x + 12; rx += 8) {
          grid.rect(rx, 188, rx + 1, 196, '#7a5634')
          grid.ellipse(rx + 0.5, 193, 3, 1.5, (px, py) => (Math.abs((px - rx - 0.5) ** 2 / 9 + (py - 193) ** 2 / 2.25 - 1) < 0.5 ? '#e8c040' : null))
        }
      } else {
        for (let lx = x - 14; lx <= x + 12; lx += 7) {
          grid.rect(lx, 186, lx + 4, 194, (px, py) => (py === 186 || py === 194 ? '#3a2a1a' : px === lx + 2 ? '#fff0b8' : '#ffb84a'))
        }
      }
    }
  })

  // ── The harvest: pumpkins, sheaves of corn, and hay bales piled about the square ──
  outlined(grid, () => {
    const pumpkin = (x: number, y: number, size: number) => {
      grid.ellipse(x, y, size * 1.3, size, (px) => ((Math.round(px - x) + 40) % 4 === 0 ? '#b8541a' : px < x - size * 0.5 ? '#f09040' : '#e0702a'))
      grid.rect(x, y - size - 2, x + 1, y - size, '#4a5a22')
    }
    for (const [x, y, size] of [[52, 232, 5], [62, 236, 4], [44, 238, 3], [346, 230, 5], [356, 236, 4], [118, 214, 3], [278, 214, 3]] as const) {
      pumpkin(x, y, size)
    }
    for (const [x, y] of [[30, 212], [366, 208]] as const) {
      grid.rect(x - 10, y, x + 10, y + 12, (px, py) => (py === y ? '#f0d878' : (px + py) % 3 === 0 ? '#b0902e' : '#d0b04a'))
      for (let sx = x - 8; sx <= x + 8; sx += 4) {
        grid.line(sx, y - 14, sx + (sx > x ? 2 : -2), y, '#c8a83a')
        grid.ellipse(sx + (sx > x ? 2 : -2), y - 15, 1.5, 3, '#e8c84a')
      }
    }
  })

  // ── Bunting and strings of lanterns criss-crossing the square ──
  for (const [from, to] of [[[60, 128], [200, 148]], [[200, 148], [344, 124]], [[80, 160], [320, 160]]] as const) {
    for (let step = 0; step <= 160; step++) {
      const t = step / 160
      const x = Math.round(from[0] + (to[0] - from[0]) * t)
      const y = Math.round(from[1] + (to[1] - from[1]) * t + 12 * Math.sin(Math.PI * t))
      grid.set(x, y, '#2a2016')
      if (step % 10 === 0) {
        const color = ['#c8302a', '#e8c040', '#2a6aaa', '#3a8a4a', '#c88aff'][(step / 10) % 5]
        grid.polygon([[x - 3, y + 1], [x + 4, y + 1], [x + 0.5, y + 8]], (px) => (px < x ? shade(color, 0.12) : shade(color, -0.12)))
      }
    }
  }
  for (const [x1, y1, color] of FAIR_LANTERNS) {
    const [x, y] = [x1 * HIGH_DETAIL, y1 * HIGH_DETAIL]
    grid.ellipse(x + 1.5, y + 2.5, 5, 5, (px, py) => ((px + py) % 2 === 0 ? mix(grid.get(px, py) ?? '#101020', color, 0.3) : null))
    grid.rect(x + 1, y - 1, x + 2, y, '#2a2016')
    grid.rect(x, y + 1, x + 3, y + 4, color)
    grid.rect(x + 1, y + 2, x + 2, y + 3, mix(color, '#ffffff', 0.5))
    grid.rect(x, y + 5, x + 3, y + 5, '#2a2016')
  }

  // ── The bonfire: a ring of stones, logs stacked in a cone, and its light warming the whole square ──
  const [fireX, fireY] = [FAIR_BONFIRE[0] * HIGH_DETAIL, 240]
  for (let index = 0; index < 16; index++) {
    const angle = (index / 16) * Math.PI * 2
    const [sx, sy] = [fireX + Math.cos(angle) * 24, fireY + Math.sin(angle) * 8]
    if (sy < fireY - 2) {
      continue
    }
    grid.ellipse(sx, sy, 4, 3, (px, py) => (py < sy ? '#7a7476' : px < sx ? '#5a5658' : '#45403f'))
  }
  for (const [x0, y0, x1, y1] of [[180, 240, 214, 216], [220, 240, 186, 216], [200, 242, 200, 212], [190, 242, 206, 214], [210, 242, 194, 214]] as const) {
    grid.line(x0, y0, x1, y1, '#4a2e16')
    grid.line(x0 + 1, y0, x1 + 1, y1, '#6a4422')
  }
  for (const [rx, ry, warmth] of [[120, 44, 0.08], [90, 32, 0.12], [60, 22, 0.18], [34, 13, 0.26]] as const) {
    grid.ellipse(fireX, fireY - 4, rx, ry, (x, y) => {
      const cell = grid.get(x, y)
      return cell && (x + y) % 2 === 0 ? mix(cell, '#ffb060', warmth) : null
    })
  }
  return grid
}

/** The fair's coloured lanterns: where each hangs and its colour, so they can glow over the scene. */
export const FAIR_LANTERNS: readonly (readonly [number, number, string])[] = [
  [48, 70, '#ffcf5a'],
  [64, 74, '#ff6a5a'],
  [82, 76, '#5ae0d0'],
  [118, 75, '#c88aff'],
  [136, 70, '#ffcf5a'],
  [154, 66, '#ff6a5a'],
  [60, 84, '#5ae0d0'],
  [86, 85, '#ffcf5a'],
  [114, 85, '#ff6a5a'],
  [140, 84, '#c88aff'],
]

/** Where the fair's bonfire burns. */
export const FAIR_BONFIRE: Point = [100, 114]

/** Scenes painted at double resolution have twice the pixels each way, for finer detail in the same frame. */
export const HIGH_DETAIL = 2

// ── The Lantern Citadel: a fortress on a spire of rock above a chasm, one narrow bridge across ──

/** Where the citadel's bridge runs at `t` (0 at your ledge, 1 at the gate), in high-detail pixels: its middle, and half its width. */
export function citadelBridgeAt(t: number): { x: number; y: number; half: number } {
  return { x: 196 + 44 * t, y: 262 - 90 * t + Math.sin(t * Math.PI) * 5, half: 22 - 18 * t }
}

export function paintLanternCitadel(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  // A deep night sky, a pale moon off to the left, and thin cloud drifting across
  grid.rect(0, 0, width - 1, height - 1, bands([[0, '#06051a'], [60, '#0c0a26'], [110, '#161236'], [160, '#201846'], [210, '#2a1c4a']]))
  for (let index = 0; index < 220; index++) {
    const x = (index * 97 + 31) % width
    const y = (index * 53 + index * index) % 200
    grid.set(x, y, index % 9 === 0 ? '#fff6dc' : index % 3 === 0 ? '#9a94c0' : '#4a466a')
  }
  grid.ellipse(132, 108, 34, 34, (x, y) => ((x * 3 + y * 5) % 29 === 0 ? '#d0c8b8' : (x - 132) * 0.6 + (y - 108) > 14 ? '#c8c0b0' : '#ece6d8'))
  grid.ellipse(132, 108, 44, 44, (x, y) => (/^#(e|c|d)/.test(grid.get(x, y) ?? '') ? null : (x + y) % 2 === 0 ? '#2a2450' : null))
  for (const [x, y, length] of [[86, 120, 110], [200, 92, 80], [150, 150, 90]] as const) {
    grid.rect(x, y, x + length, y + 2, (px, py) => ((px + py) % 3 === 0 ? null : py === y ? '#3a3260' : '#2c2650'))
  }
  // Far cliffs on either side of the chasm, and mist far down in it
  grid.polygon([[0, 176], [36, 160], [74, 172], [118, 166], [136, 300], [0, 300]], (x, y) => ((x + y) % 7 === 0 ? '#1c1832' : '#16122a'))
  grid.polygon([[318, 150], [344, 140], [372, 156], [400, 146], [400, 300], [314, 300]], (x, y) => ((x + y) % 7 === 0 ? '#1c1832' : '#16122a'))
  grid.rect(0, 236, width - 1, 276, (x, y) => ((x * 2 + y * 3) % 7 === 0 ? '#2a2448' : (x + y) % 5 === 0 ? '#221c3e' : null))
  // The spire and its fortress are drawn on their own layer, then set into the scene a little left of where they were
  // sketched, so the whole fortress sits inside the part a cutscene shows.
  const layer = new PixelGrid(width, height)
  paintSpire(layer)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const cell = layer.get(x, y)
      if (cell) {
        grid.set(x - SPIRE_SHIFT, y, cell)
      }
    }
  }
  paintBridge(grid)
  paintLedge(grid)
  return grid
}

/** How far left the spire is set from where it was sketched. */
const SPIRE_SHIFT = 30

/** The spire rising out of the chasm, with oil pouring down it and the fortress on top. */
function paintSpire(grid: PixelGrid): void {
  // The spire: a pillar of black rock rising out of the dark, lit on its moon side
  grid.polygon([[238, 300], [242, 246], [248, 206], [252, 180], [288, 180], [292, 206], [298, 246], [302, 300]], (x, y) => {
    const lit = x < 262 - (y - 180) * 0.05
    return (x * 5 + y * 3) % 17 === 0 ? '#2a2632' : lit ? ((x + y) % 4 === 0 ? '#3e3850' : '#342e44') : (x + y) % 6 === 0 ? '#14101c' : '#1a1622'
  })
  for (const [x0, y0, length] of [[250, 200, 22], [282, 214, 26], [262, 250, 30], [292, 260, 18]] as const) {
    grid.line(x0, y0, x0 + (x0 < 270 ? -4 : 4), y0 + length, '#0e0a14')
  }
  // Rivers of everlasting oil pouring off the spire into the chasm
  for (const [x, top] of [[250, 186], [290, 186], [268, 232]] as const) {
    for (let y = top; y < 300; y++) {
      const drift = Math.round(Math.sin(y / 9 + x) * 1.5)
      grid.set(x + drift, y, y % 5 === 0 ? '#ffe08a' : '#ff9a2a')
      grid.set(x + drift + 1, y, '#c8501a')
    }
  }
  // The fortress on top of the spire: a curtain wall, two slender turrets, and the great lantern tower
  const windowed = (left: number, top: number, right: number, bottom: number, wall: string) => {
    grid.rect(left, top, right, bottom, (x, y) => ((x * 3 + y) % 11 === 0 ? shade(wall, 0.08) : x <= left + 1 ? shade(wall, 0.12) : wall))
    for (let y = top + 4; y < bottom - 3; y += 6) {
      for (let x = left + 3; x < right - 2; x += 5) {
        grid.rect(x, y, x, y + 1, (x + y) % 4 ? '#ffcf5a' : '#fff0b0')
      }
    }
  }
  windowed(246, 156, 294, 180, '#221e2c')
  for (let x = 246; x <= 292; x += 4) {
    grid.rect(x, 152, x + 1, 155, '#221e2c')
  }
  for (const [x, top] of [[240, 128], [290, 134]] as const) {
    windowed(x, top, x + 10, 180, '#1e1a28')
    grid.polygon([[x - 2, top], [x + 5, top - 14], [x + 12, top]], '#141020')
    grid.set(x + 5, top - 15, '#ffcf5a')
  }
  windowed(262, 112, 278, 180, '#1c1826')
  grid.rect(256, 94, 284, 112, '#2a2420')
  grid.rect(258, 96, 282, 110, '#ffcf5a')
  grid.rect(263, 99, 277, 107, '#fff4d0')
  grid.rect(268, 101, 272, 105, '#ffffff')
  for (const x of [258, 266, 274, 282]) {
    grid.rect(x, 96, x, 110, '#2a2420')
  }
  grid.rect(254, 92, 286, 93, '#3a2e26')
  grid.polygon([[252, 92], [270, 74], [288, 92]], '#141020')
  grid.rect(269, 66, 270, 74, '#3a2e26')
  // The gate, glowing, where the bridge reaches the fortress
  grid.rect(264, 166, 276, 180, '#0a0810')
  grid.ellipse(270, 166, 6, 5, (_x, y) => (y <= 166 ? '#0a0810' : null))
  grid.rect(266, 170, 274, 180, '#7a4a1a')
  grid.rect(268, 172, 272, 180, '#ffb04a')
}

/** The bridge: planks between two ropes, narrowing from your ledge to the gate, with lanterns on posts. */
function paintBridge(grid: PixelGrid): void {
  for (let step = 0; step <= 400; step++) {
    const t = step / 400
    const { x, y, half } = citadelBridgeAt(t)
    const row = Math.round(y)
    for (let px = Math.round(x - half); px <= Math.round(x + half); px++) {
      grid.set(px, row, step % 9 < 2 ? '#2a1c12' : (px + row) % 9 === 0 ? '#6a4a2e' : '#5a3e26')
      grid.set(px, row + 1, '#2a1c12')
    }
    const rail = Math.round(4 + (1 - t) * 6)
    grid.set(Math.round(x - half) - 1, row - rail, '#8a7a5a')
    grid.set(Math.round(x + half) + 1, row - rail, '#8a7a5a')
  }
  for (const t of BRIDGE_POSTS) {
    const { x, y, half } = citadelBridgeAt(t)
    const post = Math.round(5 + (1 - t) * 7)
    for (const side of [-1, 1]) {
      const px = Math.round(x + side * (half + 1))
      grid.rect(px, Math.round(y) - post, px, Math.round(y), '#3a2a1e')
      grid.rect(px - 1, Math.round(y) - post - 3, px + 1, Math.round(y) - post - 1, '#ffcf5a')
    }
  }
}

/** Your side of the chasm: a ledge of broken rock where the bridge is tied off. */
function paintLedge(grid: PixelGrid): void {
  grid.polygon([[0, 264], [60, 258], [140, 264], [170, 260], [222, 260], [262, 264], [340, 258], [400, 264], [400, 300], [0, 300]], (x, y) => {
    if (y < 268) {
      return (x + y) % 3 === 0 ? '#5a5060' : '#4a4252'
    }
    return speckle(x, y, 7) ? '#3a3442' : (x * 3 + y) % 19 === 0 ? '#1a1620' : '#2a2632'
  })
  for (const [x, y, size] of [[110, 276, 8], [124, 282, 5], [300, 278, 9], [318, 286, 6], [88, 290, 6]] as const) {
    grid.ellipse(x, y, size, size * 0.6, (px, py) => (py < y ? '#5a5262' : px < x ? '#3e3848' : '#2a2632'))
  }
  for (const x of [172, 218]) {
    grid.rect(x, 248, x + 3, 268, '#3a2a1e')
    grid.rect(x, 248, x + 3, 249, '#5a4a36')
  }
}

/** How far along the bridge its lantern posts stand. */
const BRIDGE_POSTS = [0.12, 0.32, 0.52, 0.72, 0.88]

/** Where the citadel's great lantern hangs, in the scene's usual coordinates, for the moths circling it. */
export const CITADEL_LANTERN: Point = [120, 51]

/** Where the lanterns along the bridge hang, in the scene's usual coordinates. */
export const BRIDGE_LANTERNS: readonly Point[] = BRIDGE_POSTS.flatMap((t) => {
  const { x, y, half } = citadelBridgeAt(t)
  const post = Math.round(5 + (1 - t) * 7)
  return [-1, 1].map((side) => [Math.round((x + side * (half + 1)) / HIGH_DETAIL), Math.round((y - post - 2) / HIGH_DETAIL)] as const)
})

// ── Inside the Lantern Citadel: one hall going up and up, hung with lanterns, a moth in each ─

export function paintLanternHall(): PixelGrid {
  const width = SCENE_WIDTH * HIGH_DETAIL
  const height = SCENE_HEIGHT * HIGH_DETAIL
  const grid = new PixelGrid(width, height)
  const FLOOR = 224
  const LANTERNLIGHT: PropLight = { top: '#ffd890', side: '#e8a858' }
  const lanterns = HALL_LANTERNS.map(([x, y]) => [x * HIGH_DETAIL, y * HIGH_DETAIL] as const)
  const GOLD_LIGHT = '#f0c860'
  const GOLD_DARK = '#8a6224'
  /** A moth, wings spread, carved or inlaid at a point: lit edges on its upper wings, shadowed lower ones. */
  const moth = (cx: number, cy: number, size: number, light: string, dark: string) => {
    grid.polygon([[cx, cy], [cx - size * 1.6, cy - size], [cx - size * 1.8, cy - size * 0.2], [cx - size * 0.6, cy + size * 0.2]], light)
    grid.polygon([[cx, cy], [cx + size * 1.6, cy - size], [cx + size * 1.8, cy - size * 0.2], [cx + size * 0.6, cy + size * 0.2]], light)
    grid.polygon([[cx, cy], [cx - size * 1.1, cy + size * 0.4], [cx - size * 0.7, cy + size * 1.2], [cx - size * 0.1, cy + size * 0.6]], dark)
    grid.polygon([[cx, cy], [cx + size * 1.1, cy + size * 0.4], [cx + size * 0.7, cy + size * 1.2], [cx + size * 0.1, cy + size * 0.6]], dark)
    grid.rect(cx, Math.round(cy - size * 0.6), cx, Math.round(cy + size), dark)
    grid.line(cx, cy - size * 0.6, cx - size * 0.6, cy - size * 1.3, dark)
    grid.line(cx, cy - size * 0.6, cx + size * 0.6, cy - size * 1.3, dark)
  }
  // ── Dark stone walls, the hall rising out of sight into blackness ──
  fineMasonry(grid, 0, 0, width - 1, FLOOR, '#2a2232', 20, 12)
  grid.rect(0, 0, width - 1, FLOOR, (x, y) => {
    // The higher up, the deeper the dark, dithered so it fades without a line.
    const dark = Math.max(0, 1 - y / 150)
    return dark > bayer(x, y) ? mix(grid.get(x, y) ?? '#2a2232', '#08060c', 0.75) : null
  })
  // Hundreds more lanterns far up in the dark, too high to make out: specks of gold, each with a faint halo.
  for (let index = 0; index < 180; index++) {
    const [x, y] = [(index * 73 + 11) % width, 4 + ((index * 29) % 96)]
    const near = index % 4 === 0
    if (near) {
      grid.ellipse(x, y, 2, 2, (px, py) => mix(grid.get(px, py) ?? '#08060c', '#6a4a2a', 0.5))
    }
    grid.set(x, y, near ? '#ffd27a' : index % 3 ? '#8a6a3a' : '#c89a4a')
  }

  // ── A tall stained-glass window high on the back wall: a great lantern burning, moths circling it ──
  const [windowX, windowTop, windowBottom, windowHalf] = [200, 70, 168, 26]
  grid.rect(windowX - windowHalf - 6, windowTop, windowX + windowHalf + 6, windowBottom + 6, (x, y) => (y > windowBottom ? '#5a4a52' : x < windowX - windowHalf || x > windowX + windowHalf ? '#3a2e38' : null))
  grid.ellipse(windowX, windowTop, windowHalf + 6, windowHalf + 6, (_x, y) => (y > windowTop ? null : '#3a2e38'))
  const inWindow = (x: number, y: number) => Math.abs(x - windowX) <= windowHalf && y <= windowBottom && (y >= windowTop || Math.hypot(x - windowX, y - windowTop) <= windowHalf)
  for (let y = windowTop - windowHalf; y <= windowBottom; y++) {
    for (let x = windowX - windowHalf; x <= windowX + windowHalf; x++) {
      if (!inWindow(x, y)) {
        continue
      }
      // Rays of amber light from the lantern at the window's heart, in panes of deeper and paler glass.
      const [dx, dy] = [x - windowX, y - 112]
      const ray = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 16) % 2
      const distance = Math.hypot(dx, dy)
      const pane = distance < 12 ? '#fff0b0' : ray ? '#e8a040' : '#b8642a'
      grid.set(x, y, mix(pane, '#3a1a20', Math.min(0.5, distance / 90)))
    }
  }
  // The lead lines: rings round the lantern, and the pane edges.
  for (let y = windowTop - windowHalf; y <= windowBottom; y++) {
    for (let x = windowX - windowHalf; x <= windowX + windowHalf; x++) {
      const distance = Math.hypot(x - windowX, y - 112)
      if (inWindow(x, y) && (Math.abs(distance - 22) < 0.6 || Math.abs(distance - 40) < 0.6 || (y - windowTop) % 26 === 25)) {
        grid.set(x, y, '#2a1a1e')
      }
    }
  }
  // The great lantern pictured in the glass, and the moths circling it.
  grid.rect(windowX - 5, 104, windowX + 5, 120, (x) => (x === windowX - 5 || x === windowX + 5 ? '#5a3a1e' : '#fff8d8'))
  grid.polygon([[windowX - 7, 104], [windowX, 96], [windowX + 7, 104]], '#5a3a1e')
  grid.rect(windowX - 6, 120, windowX + 6, 122, '#5a3a1e')
  for (const angle of [0.3, 1.5, 2.6, 3.8, 5.0]) {
    moth(Math.round(windowX + Math.cos(angle) * 30), Math.round(112 + Math.sin(angle) * 30), 3, '#3a2026', '#24141a')
  }
  grid.rect(windowX - windowHalf, windowTop - windowHalf, windowX + windowHalf, windowBottom, (x, y) => (inWindow(x, y) && !inWindow(x - 1, y) ? '#2a1a1e' : inWindow(x, y) && !inWindow(x + 1, y) ? '#2a1a1e' : null))
  // Moths carved in relief on the walls, faint in the dark.
  for (const [x, y] of [[124, 186], [276, 186], [112, 132], [288, 140], [150, 200], [250, 200]] as const) {
    moth(x, y, 5, '#4a3e48', '#1e1822')
  }

  // ── Two great pillars framing the hall, ribbed arches springing from them into the dark ──
  for (const [x, facing] of [[72, 1], [328, -1]] as const) {
    grid.rect(x - 14, 0, x + 14, FLOOR, (px, py) => {
      if ((py % 24) === 23) {
        return '#120e16'
      }
      const toward = facing > 0 ? px - (x - 14) : x + 14 - px
      const tone = toward > 22 ? '#6a5a5a' : toward > 14 ? '#4a3e44' : toward > 6 ? '#342a34' : '#241c26'
      return mix(tone, '#08060c', Math.max(0, 1 - py / 130) * 0.8)
    })
    grid.rect(x - 18, FLOOR - 12, x + 18, FLOOR, (px, py) => (py === FLOOR - 12 ? '#6a5a5a' : facing > 0 === px > x ? '#4a3e44' : '#2a2230'))
    // Gold filigree bands up the pillar, scrolling, and a gilded moth set into it at eye height.
    for (const bandY of [96, 144, FLOOR - 16]) {
      grid.rect(x - 14, bandY, x + 14, bandY + 3, (px, py) => (py === bandY || py === bandY + 3 ? GOLD_DARK : (px + py) % 4 === 0 ? GOLD_DARK : GOLD_LIGHT))
      for (let px = x - 12; px <= x + 12; px += 6) {
        grid.set(px, bandY + 5, GOLD_DARK)
        grid.set(px + 1, bandY + 6, GOLD_DARK)
        grid.set(px - 1, bandY + 6, GOLD_DARK)
      }
    }
    moth(x, 120, 5, GOLD_LIGHT, GOLD_DARK)
    grid.rect(x - 14, 0, x - 14, FLOOR - 12, mix(GOLD_DARK, '#08060c', 0.3))
    grid.rect(x + 14, 0, x + 14, FLOOR - 12, mix(GOLD_DARK, '#08060c', 0.3))
    for (const offset of [0, 10]) {
      // Ribs of the vault arching inward off the pillar.
      for (let step = 0; step < 60; step++) {
        const t = step / 60
        const [px, py] = [x + facing * (t * 80 + offset), 40 - Math.sin(t * Math.PI * 0.5) * 30 + offset]
        grid.rect(Math.round(px), Math.round(py), Math.round(px) + 1, Math.round(py) + 1, mix('#3a3040', '#08060c', 0.6))
      }
    }
  }

  // ── Warm light from every lantern washing over the stone around it ──
  for (const [x, y] of lanterns) {
    grid.ellipse(x, y + 4, 34, 30, (px, py) => {
      const cell = grid.get(px, py)
      const glow = 1 - Math.hypot((px - x) / 34, (py - y - 4) / 30)
      return cell && glow * 0.8 > bayer(px, py) * 0.9 ? mix(cell, '#a8703a', glow * 0.45) : null
    })
  }

  // ── A spiral stair climbing the back wall into the dark: worn treads with gold edges, a railing ──
  for (let step = 0; step < 14; step++) {
    const turn = Math.floor(step / 7) % 2
    const x = (turn ? 58 + (step % 7) * 9 : 130 - (step % 7) * 9) * HIGH_DETAIL
    const y = (106 - step * 6) * HIGH_DETAIL
    const fade = Math.max(0, 1 - y / 220) * 0.6
    const shadeTo = (color: string) => mix(color, '#08060c', fade)
    // Solid stone under each tread, stepping down with the stair, so it reads as a staircase built against the wall.
    grid.rect(x + 1, y + 8, x + 23, y + 20, (px, py) => shadeTo((py - y) % 6 === 5 ? '#241c26' : px < x + 4 ? '#4a3e44' : '#3a3038'))
    grid.rect(x + 2, y + 21, x + 24, y + 24, (px, py) => (bayer(px, py) < 0.5 ? mix(grid.get(px, py) ?? '#2a2232', '#08060c', 0.6) : null))
    grid.rect(x, y, x + 24, y + 7, (px, py) => shadeTo(py === y ? '#c89a4a' : py === y + 1 ? '#8a7466' : px < x + 3 ? '#7a6a5a' : (px + step) % 9 === 0 ? '#4a4040' : '#5a4e48'))
    grid.rect(x, y + 8, x + 24, y + 9, '#14101a')
    const post = x + (turn ? 24 : 0)
    grid.rect(post, y - 10, post + 1, y, shadeTo('#4a3a2e'))
  }
  for (let step = 0; step < 13; step++) {
    const turn = Math.floor(step / 7) % 2
    const x = (turn ? 58 + (step % 7) * 9 : 130 - (step % 7) * 9) * HIGH_DETAIL
    const [x0, y0] = [x + (turn ? 24 : 0), (101 - step * 6) * HIGH_DETAIL]
    const [x1, y1] = [x + (turn ? 6 : 18), (95 - step * 6) * HIGH_DETAIL]
    grid.line(x0, y0, x1, y1, GOLD_LIGHT)
    grid.line(x0, y0 + 1, x1, y1 + 1, GOLD_DARK)
  }

  // ── Polished flagstones, a gold line inlaid round each, the lanterns reflected in them ──
  grid.rect(0, FLOOR, width - 1, height - 1, (x, y) => {
    const row = Math.floor((y - FLOOR) / 18)
    const across = (x + row * 18) % 36
    if ((y - FLOOR) % 18 === 17 || across === 0) {
      return '#5a4426'
    }
    const depth = (y - FLOOR) / 76
    return hash(x, y) < 0.03 ? '#3a3040' : mix('#2a2432', '#1a161e', depth)
  })
  // A great medallion inlaid in the floor: gold rings, and a moth spread across the middle.
  grid.ellipse(200, 262, 64, 22, (x, y) => {
    const ring = Math.hypot((x - 200) / 64, (y - 262) / 22)
    return Math.abs(ring - 1) < 0.04 || Math.abs(ring - 0.78) < 0.05 ? GOLD_DARK : ring < 0.78 ? mix(grid.get(x, y) ?? '#2a2432', '#3a2a22', 0.4) : null
  })
  moth(200, 262, 9, '#8a6a34', GOLD_DARK)
  for (const [x, y] of lanterns) {
    // Each lantern's reflection: a wavering streak of gold straight down in the polished stone.
    // Lanterns higher up reflect farther down the floor, and every reflection is faint, so they read as a sheen.
    const [start, length] = [FLOOR + 10 + y / 12, 10 + y / 6]
    for (let row = 0; row < length; row++) {
      const py = Math.round(start + row)
      const fade = (1 - row / length) * 0.5
      for (let px = x - 1; px <= x + 1; px++) {
        if (fade * (px === x ? 1 : 0.4) > bayer(px, py)) {
          grid.set(px, py, mix(grid.get(px, py) ?? '#2a2432', '#c89a4a', fade * 0.7))
        }
      }
    }
  }

  // ── Lanterns hanging on chains at every height, glass panes in iron frames, a moth inside each one ──
  for (const [x, y] of lanterns) {
    // A gilded chain: links alternating face-on and edge-on.
    for (let cy = 0; cy < y - 10; cy += 3) {
      const link = mix(cy % 6 ? GOLD_DARK : GOLD_LIGHT, '#08060c', Math.max(0, 1 - cy / 120) * 0.7)
      grid.rect(cy % 6 ? x : x - 1, cy, cy % 6 ? x : x + 1, cy + 1, link)
    }
    prop(grid, (layer) => {
      // A pointed roof with a spire, curled iron scrolls at its eaves.
      layer.polygon([[x - 5, y - 4], [x, y - 9], [x + 5, y - 4]], '#3a2a1e')
      layer.rect(x, y - 12, x, y - 9, GOLD_DARK)
      layer.set(x, y - 13, GOLD_LIGHT)
      layer.rect(x - 6, y - 4, x + 6, y - 3, '#4a3626')
      for (const side of [-1, 1]) {
        layer.set(x + side * 7, y - 4, '#4a3626')
        layer.set(x + side * 7, y - 5, '#4a3626')
        layer.set(x + side * 6, y - 6, '#4a3626')
      }
      layer.rect(x - 4, y - 2, x + 4, y + 8, (px, py) => {
        if (px === x - 4 || px === x + 4 || px === x) {
          return '#3a2a1e'
        }
        return py < y + 2 ? '#fff4d0' : px < x ? '#ffe08a' : '#ffcf5a'
      })
      // The moth: two dark wings pressed against the glass.
      layer.rect(x - 2, y + 2, x - 1, y + 4, '#5a4a3a')
      layer.rect(x + 1, y + 2, x + 2, y + 4, '#5a4a3a')
      layer.rect(x, y + 3, x, y + 4, '#3a2a1e')
      layer.rect(x - 5, y + 9, x + 5, y + 10, '#4a3626')
      // A finial hanging below: a gold bead and a little point.
      layer.rect(x - 1, y + 11, x + 1, y + 12, GOLD_DARK)
      layer.set(x, y + 13, GOLD_LIGHT)
      layer.set(x, y + 14, '#3a2a1e')
    }, LANTERNLIGHT)
  }
  return grid
}

/** The lanterns hanging in the citadel's hall: where each one hangs. */
export const HALL_LANTERNS: readonly Point[] = [
  [44, 46],
  [52, 70],
  [62, 36],
  [70, 58],
  [80, 80],
  [86, 44],
  [96, 64],
  [104, 34],
  [112, 52],
  [122, 74],
  [128, 40],
  [138, 60],
  [146, 32],
  [152, 78],
  [158, 50],
]

