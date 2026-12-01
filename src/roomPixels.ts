import { PixelGrid, shade } from './pixel'
import type { RoomLayout } from './room'

/** Furniture sprites are painted 32×32 for detail, and drawn 20 room pixels across, a little smaller than a tile. */
export const FURNITURE_SIZE = 32
export const FURNITURE_DRAWN = 20

/** Floor tiles are 32 wide and 16 high; walls rise 48 above the floor. */
export const TILE_WIDTH = 32
export const TILE_HEIGHT = 16
export const WALL_HEIGHT = 48

/** A room's painted size and where its back corner sits, so any floor size fits snugly in the frame. */
export function roomGeometry(room: RoomLayout) {
  const half = (TILE_WIDTH / 2) * room.floorSize
  const drop = (TILE_HEIGHT / 2) * room.floorSize
  const top = room.kind === 'indoor' ? WALL_HEIGHT + 6 : 8
  return { width: 2 * half + 16, height: top + 2 * drop + 10, backCorner: [half + 8, top] as const, half, drop }
}

/** The middle of a floor tile, in room pixels. */
export function tileCenter(room: RoomLayout, column: number, row: number): readonly [number, number] {
  const [cx, cy] = roomGeometry(room).backCorner
  return [cx + (column - row) * (TILE_WIDTH / 2), cy + (column + row + 1) * (TILE_HEIGHT / 2)]
}

const WOOD = { light: '#c08a52', base: '#94643a', dark: '#5e3e22' }
const OAK = { light: '#d8a868', base: '#a8743e', dark: '#6e4824' }
const IRON = { light: '#9aa0aa', base: '#5e646e', dark: '#33363e' }
const GOLD = { light: '#ffe08a', base: '#d8a23a', dark: '#8a6418' }
const RED = { light: '#d04a3a', base: '#9a2a22', dark: '#5e1814' }
const STONE = { light: '#b4aca0', base: '#847c72', dark: '#524c46' }
const FLAME = '#ffb03a'
const FLAME_CORE = '#fff1c4'
const CLOTH = { light: '#6a8ad4', base: '#4a6ab4', dark: '#2e4680' }
const LEAF = { light: '#7ac46a', base: '#4e9a4a', dark: '#2e6a32' }
const TERRACOTTA = { light: '#e08a5a', base: '#c06a3e', dark: '#7e3e22' }
const CANDLE = { light: '#fbf6e8', base: '#e8dcc0', dark: '#b8a888' }

/** Shades a fill lighter on the left and darker on the right, as if lit from a window on the left. */
function lit(ramp: { light: string; base: string; dark: string }, left: number, right: number) {
  return (x: number) => {
    const along = (x - left) / Math.max(1, right - left)
    return along < 0.25 ? ramp.light : along < 0.75 ? ramp.base : ramp.dark
  }
}

/** A small flame: an orange teardrop with a pale core. */
function flame(grid: PixelGrid, x: number, y: number, height = 5) {
  grid.polygon([[x - 1.5, y + height], [x, y], [x + 1.5, y + height]], FLAME)
  grid.rect(Math.round(x) - 1, y + height - 2, Math.round(x), y + height, FLAME)
  grid.rect(Math.round(x) - 1, y + height - 3, Math.round(x) - 1, y + height - 1, FLAME_CORE)
}

/**
 * An empty room. Indoors: an isometric box with plastered walls over a timber wainscot and a plank floor. Outdoors:
 * an open plot of grass with a low fence along the back.
 */
export function paintRoom(room: RoomLayout): PixelGrid {
  const { width, height, backCorner, half, drop } = roomGeometry(room)
  const [cx, cy] = backCorner
  const grid = new PixelGrid(width, height)
  const left: [number, number] = [cx - half, cy + drop]
  const right: [number, number] = [cx + half, cy + drop]
  const front: [number, number] = [cx, cy + 2 * drop]
  grid.rect(0, 0, width - 1, height - 1, (x, y) => ((x * 7 + y * 5) % 31 === 0 ? '#1a1418' : '#0e0b0e'))

  if (room.kind === 'indoor') {
    // The two back walls, the left one a shade darker, with beams and a wainscot along the bottom
    const wall = (side: -1 | 1) => (x: number, y: number) => {
      const along = Math.abs(x - cx)
      const floorY = cy + along / 2
      if (y > floorY) {
        return null
      }
      if (along % 32 < 3) {
        return along % 32 === 0 ? WOOD.light : WOOD.dark
      }
      if (y > floorY - 9) {
        return y === Math.round(floorY - 9) ? WOOD.light : along % 9 === 0 ? WOOD.dark : WOOD.base
      }
      const [leftWall, rightWall] = room.walls ?? ['#45363e', '#54424a']
      const base = side < 0 ? leftWall : rightWall
      return (x * 7 + y * 3) % 23 === 0 ? shade(base, -0.18) : base
    }
    grid.polygon([left, [cx, cy], [cx, cy - WALL_HEIGHT], [left[0], left[1] - WALL_HEIGHT]], wall(-1))
    grid.polygon([[cx, cy], right, [right[0], right[1] - WALL_HEIGHT], [cx, cy - WALL_HEIGHT]], wall(1))
    grid.line(left[0], left[1] - WALL_HEIGHT, cx, cy - WALL_HEIGHT, WOOD.dark)
    grid.line(cx, cy - WALL_HEIGHT, right[0], right[1] - WALL_HEIGHT, WOOD.dark)
    grid.line(cx, cy - WALL_HEIGHT, cx, cy, '#2a1c22')
  } else {
    // A low wooden fence along the two back edges of the plot
    for (const end of [left, right]) {
      grid.line(cx, cy - 6, end[0], end[1] - 6, WOOD.base)
      for (let step = 0; step <= half; step += 8) {
        const x = cx + Math.sign(end[0] - cx) * step
        grid.line(x, cy + step / 2 - 9, x, cy + step / 2, WOOD.dark)
      }
    }
  }

  // The floor: planks running along the room indoors, grass with tufts and flowers outdoors
  grid.polygon([[cx, cy], right, front, left], (x, y) => {
    const u = (y - cy) / (TILE_HEIGHT / 2) + (x - cx) / (TILE_WIDTH / 2)
    const v = (y - cy) / (TILE_HEIGHT / 2) - (x - cx) / (TILE_WIDTH / 2)
    if (room.kind === 'outdoor') {
      return (x * 5 + y * 3) % 41 === 0 ? '#e8d84a' : (x + y * 7) % 13 === 0 ? '#5ab45e' : u + v > room.floorSize * 2 ? '#3e8a4a' : '#357a40'
    }
    if (Math.abs(u - Math.round(u)) < 0.12 && Math.round(u) % 2 === 0) {
      return OAK.dark
    }
    if ((Math.floor(u) * 7 + Math.floor(v / 3) * 5) % 11 === 0 && Math.abs(v - Math.round(v)) < 0.1) {
      return OAK.dark
    }
    return (x * 3 + y * 5) % 19 === 0 ? OAK.light : u + v > room.floorSize * 2 ? OAK.base : WOOD.base
  })
  // The floor's front edges, showing the thickness of the boards (or the soil)
  const edge = room.kind === 'indoor' ? [WOOD.dark, '#3e2816'] : ['#5a3a22', '#4a2e1a']
  grid.polygon([left, front, [front[0], front[1] + 5], [left[0], left[1] + 5]], edge[0])
  grid.polygon([front, right, [right[0], right[1] + 5], [front[0], front[1] + 5]], edge[1])
  return grid
}

type Painter = (grid: PixelGrid) => void

const PAINTERS: Record<string, Painter> = {
  rug(grid) {
    grid.ellipse(15.5, 23, 15, 7.5, (x, y) => {
      const rx = Math.abs(x - 15.5) / 15
      const ry = Math.abs(y - 23) / 7.5
      const edge = rx * rx + ry * ry
      if (edge > 0.72) {
        return (x + y) % 2 ? GOLD.base : GOLD.dark
      }
      if (edge > 0.6) {
        return RED.dark
      }
      return Math.abs(x - 15.5) / 2 + Math.abs(y - 23) < 4 ? GOLD.light : (Math.abs(x - 15.5) + Math.abs(y - 23) * 2) % 6 < 1 ? GOLD.base : RED.base
    })
    for (const x of [1, 30]) {
      for (let y = 20; y <= 26; y += 2) {
        grid.set(x + (x < 15 ? -1 : 1), y, GOLD.light)
      }
    }
  },
  chair(grid) {
    // Back posts and slats, a cushioned seat, and four legs
    for (const x of [8, 22]) {
      grid.rect(x, 3, x + 2, 30, lit(WOOD, x, x + 2))
    }
    grid.rect(8, 3, 24, 5, lit(WOOD, 8, 24))
    for (const y of [9, 13]) {
      grid.rect(10, y, 22, y + 1, WOOD.base)
    }
    grid.rect(6, 18, 26, 21, lit(OAK, 6, 26))
    grid.rect(7, 16, 25, 18, (x) => (x < 12 ? '#c84a3a' : x < 22 ? RED.base : RED.dark))
    grid.rect(6, 22, 8, 30, WOOD.dark)
    grid.rect(24, 22, 26, 30, WOOD.dark)
    grid.rect(6, 26, 26, 26, WOOD.base)
  },
  plant(grid) {
    // A terracotta pot with a rim, and a fern spilling out of it
    grid.polygon([[8, 20], [24, 20], [22, 31], [10, 31]], lit(TERRACOTTA, 8, 24))
    grid.rect(7, 18, 25, 21, lit(TERRACOTTA, 7, 25))
    grid.rect(7, 21, 25, 21, TERRACOTTA.dark)
    grid.rect(10, 17, 22, 18, '#3a2a1e')
    const fronds: [number, number, number, number][] = [
      [16, 18, 4, 4],
      [16, 18, 28, 5],
      [16, 18, 15, 0],
      [16, 18, 2, 12],
      [16, 18, 30, 13],
      [16, 18, 9, 2],
      [16, 18, 23, 1],
    ]
    for (const [x0, y0, x1, y1] of fronds) {
      grid.line(x0, y0, x1, y1, LEAF.dark)
      const steps = 6
      for (let step = 1; step <= steps; step++) {
        const x = Math.round(x0 + ((x1 - x0) * step) / steps)
        const y = Math.round(y0 + ((y1 - y0) * step) / steps)
        grid.set(x - 1, y, LEAF.base)
        grid.set(x + 1, y - 1, LEAF.light)
        grid.set(x, y + 1, LEAF.base)
      }
    }
  },
  lamp(grid) {
    // A brass oil lamp on a tall iron stand, its glass glowing
    grid.rect(14, 12, 17, 28, lit(IRON, 14, 17))
    grid.ellipse(15.5, 29.5, 7, 2.5, lit(IRON, 9, 22))
    grid.rect(10, 9, 21, 12, lit(GOLD, 10, 21))
    grid.ellipse(15.5, 5.5, 6, 5, (x) => (x < 13 ? '#fff4c8' : x < 18 ? '#f0d890' : '#c8a860'))
    flame(grid, 15.5, 2, 5)
    grid.rect(10, 1, 21, 1, GOLD.dark)
  },
  table(grid) {
    // A trestle table with a candle, an open book, and a mug on it
    grid.rect(1, 14, 30, 17, lit(OAK, 1, 30))
    grid.rect(1, 18, 30, 19, OAK.dark)
    for (const x of [3, 26]) {
      grid.rect(x, 20, x + 2, 31, lit(WOOD, x, x + 2))
    }
    grid.rect(5, 26, 26, 27, WOOD.base)
    grid.rect(5, 9, 6, 13, CANDLE.base)
    flame(grid, 5.5, 4, 4)
    grid.rect(11, 11, 21, 13, '#f4ecd8')
    grid.line(16, 11, 16, 13, '#a89878')
    grid.rect(12, 12, 15, 12, '#8a7a5a')
    grid.rect(24, 9, 27, 13, lit(IRON, 24, 27))
    grid.rect(28, 10, 28, 12, IRON.dark)
  },
  chest(grid) {
    // A plank chest with a rounded lid, iron straps, and a gold lock
    grid.rect(3, 14, 28, 30, (x, y) => ((y - 14) % 5 === 0 ? WOOD.dark : lit(WOOD, 3, 28)(x)))
    grid.ellipse(15.5, 14, 12.5, 7, (x, y) => (y > 14 ? null : (y - 7) % 4 === 0 ? WOOD.dark : lit(OAK, 3, 28)(x)))
    grid.rect(3, 14, 28, 15, IRON.dark)
    for (const x of [7, 23]) {
      grid.rect(x, 8, x + 1, 30, (_px, y) => (y % 4 === 0 ? IRON.light : IRON.base))
    }
    grid.rect(13, 15, 18, 20, lit(GOLD, 13, 18))
    grid.rect(15, 17, 16, 18, '#3a2a1e')
    grid.rect(3, 30, 28, 31, WOOD.dark)
  },
  bed(grid) {
    // A wooden bed with a carved headboard, white sheets, a pillow, and a patterned blue quilt
    grid.rect(1, 6, 5, 31, lit(WOOD, 1, 5))
    grid.ellipse(3, 6, 2.5, 3, WOOD.light)
    grid.rect(26, 16, 30, 31, lit(WOOD, 26, 30))
    grid.rect(4, 17, 28, 24, '#ece6dc')
    grid.rect(6, 13, 13, 18, (x) => (x < 9 ? '#ffffff' : '#ddd6ca'))
    grid.rect(10, 15, 28, 24, (x, y) => ((x + y) % 6 === 0 ? CLOTH.light : y > 22 ? CLOTH.dark : (x - y) % 6 === 0 ? CLOTH.dark : CLOTH.base))
    grid.rect(10, 15, 28, 15, CLOTH.light)
    grid.rect(4, 25, 28, 27, lit(OAK, 4, 28))
    grid.rect(4, 28, 6, 31, WOOD.dark)
  },
  bookshelf(grid) {
    // A tall shelf of books in every colour, with a candle and a skull on top
    grid.rect(2, 4, 29, 31, lit(WOOD, 2, 29))
    grid.rect(4, 6, 27, 30, '#2a1c12')
    const colors = ['#9a2a22', '#3a5a9a', '#3e8a4a', '#d8a23a', '#6a3a8a', '#8a5a2e', '#2a6a7a']
    for (const top of [6, 14, 22]) {
      grid.rect(4, top + 7, 27, top + 7, WOOD.light)
      for (let x = 4; x < 27; x += 2) {
        const height = 4 + ((x * 7 + top) % 3)
        const color = colors[(x * 3 + top) % colors.length]
        if ((x + top) % 11 === 0) {
          grid.line(x, top + 6, x + 2, top + 2, color)
          continue
        }
        grid.rect(x, top + 7 - height, x + 1, top + 6, (px) => (px === x ? color : shade(color, -0.3)))
        grid.set(x, top + 7 - height + 1, '#f4ecd8')
      }
    }
    grid.rect(5, 0, 6, 3, CANDLE.base)
    grid.ellipse(23, 2, 2.5, 2, '#e8e2d0')
    grid.set(22, 2, '#2a1c12')
    grid.set(24, 2, '#2a1c12')
  },
  trophy(grid) {
    // A horned helm on a carved stand
    grid.rect(14, 15, 17, 27, lit(WOOD, 14, 17))
    grid.rect(8, 27, 23, 31, lit(OAK, 8, 23))
    grid.rect(8, 27, 23, 27, OAK.light)
    grid.ellipse(15.5, 10, 7.5, 7, (x, y) => (y > 12 ? null : lit(IRON, 8, 23)(x)))
    grid.rect(8, 11, 23, 14, (x) => (x % 3 === 0 ? IRON.dark : IRON.base))
    grid.rect(14, 8, 17, 14, IRON.dark)
    grid.set(12, 12, '#1a1a1e')
    grid.set(19, 12, '#1a1a1e')
    grid.polygon([[8, 8], [2, 3], [1, 0], [4, 1], [9, 6]], (x) => (x < 4 ? '#f4ecd8' : '#d4c8a8'))
    grid.polygon([[23, 8], [29, 3], [30, 0], [27, 1], [22, 6]], (x) => (x > 27 ? '#f4ecd8' : '#d4c8a8'))
    grid.set(10, 5, '#ffffff')
  },
  fireplace(grid) {
    // Stone blocks, a heavy mantel with a candle, and a fire with logs
    grid.rect(0, 4, 31, 31, (x, y) => {
      const row = Math.floor((y - 4) / 4)
      const brick = Math.floor((x + (row % 2) * 4) / 8)
      if ((y - 4) % 4 === 3 || (x + (row % 2) * 4) % 8 === 7) {
        return STONE.dark
      }
      return (brick + row) % 3 === 0 ? STONE.light : STONE.base
    })
    grid.rect(0, 2, 31, 5, lit(WOOD, 0, 31))
    grid.rect(0, 5, 31, 5, WOOD.dark)
    grid.rect(26, 0, 27, 1, CANDLE.base)
    grid.ellipse(15.5, 18, 9, 7, (_x, y) => (y < 18 ? '#120c0a' : null))
    grid.rect(7, 18, 24, 31, '#120c0a')
    grid.rect(8, 27, 23, 29, '#5e3e22')
    grid.rect(10, 26, 21, 27, '#7e5432')
    grid.polygon([[9, 27], [12, 18], [14, 22], [16, 14], [18, 21], [20, 17], [23, 27]], FLAME)
    grid.polygon([[12, 27], [14, 22], [16, 18], [18, 23], [20, 27]], '#ffd27a')
    grid.polygon([[14, 27], [16, 22], [18, 27]], FLAME_CORE)
  },
  banner(grid) {
    // A cloth banner on a rod with gold finials, a crest, and tassels
    grid.rect(2, 1, 29, 2, lit(WOOD, 2, 29))
    grid.ellipse(2, 1.5, 1.5, 1.5, GOLD.base)
    grid.ellipse(29, 1.5, 1.5, 1.5, GOLD.base)
    grid.polygon([[5, 3], [26, 3], [26, 26], [15.5, 21], [5, 26]], (x) => ((x - 5) % 7 === 0 ? RED.dark : lit(RED, 5, 26)(x)))
    grid.rect(5, 3, 26, 4, RED.dark)
    grid.polygon([[11, 8], [20, 8], [20, 13], [15.5, 17], [11, 13]], lit(GOLD, 11, 20))
    grid.rect(15, 9, 16, 15, RED.base)
    grid.rect(12, 11, 19, 12, RED.base)
    for (const x of [6, 25]) {
      grid.line(x, 25, x, 29, GOLD.dark)
      grid.rect(x - 1, 29, x + 1, 30, GOLD.base)
    }
  },
  sconce(grid) {
    // An iron wall plate and arm holding three dripping candles
    grid.ellipse(15.5, 22, 4, 6, lit(IRON, 11, 20))
    grid.rect(4, 19, 27, 20, lit(IRON, 4, 27))
    for (const [x, top] of [[6, 9], [15, 6], [24, 10]] as const) {
      grid.rect(x - 2, 18, x + 3, 18, IRON.dark)
      grid.rect(x - 1, top, x + 2, 17, lit(CANDLE, x - 1, x + 2))
      grid.set(x + 2, top + 3, CANDLE.light)
      grid.set(x + 2, top + 4, CANDLE.light)
      flame(grid, x + 0.5, top - 6, 5)
    }
  },
  painting(grid) {
    // A gilded frame around a stormy sea and a little ship
    grid.rect(0, 3, 31, 28, lit(GOLD, 0, 31))
    grid.rect(2, 5, 29, 26, GOLD.dark)
    for (const [x, y] of [[0, 3], [30, 3], [0, 27], [30, 27]] as const) {
      grid.rect(x, y, x + 1, y + 1, GOLD.light)
    }
    grid.rect(3, 6, 28, 25, (x, y) => {
      if (y < 13) {
        return (x * 3 + y * 5) % 13 === 0 ? '#8a9ab4' : y < 9 ? '#4a5a7a' : '#5e6e8a'
      }
      return (x + y * 2) % 7 === 0 ? '#e8eef4' : (x - y) % 5 === 0 ? '#1e3a5a' : '#2a4a6a'
    })
    grid.polygon([[10, 17], [20, 17], [18, 20], [12, 20]], '#5e3e22')
    grid.rect(14, 10, 14, 17, '#3a2a1e')
    grid.polygon([[15, 10], [20, 15], [15, 15]], '#f4ecd8')
    grid.ellipse(25, 9, 2, 2, '#f0ead0')
  },
  flowerbed(grid) {
    // A raised wooden bed of soil, crowded with marigolds and one weed
    grid.rect(2, 20, 29, 30, lit(WOOD, 2, 29))
    grid.rect(3, 19, 28, 22, '#4a3020')
    for (let index = 0; index < 9; index++) {
      const x = 5 + index * 3
      const y = 13 + ((index * 5) % 5)
      grid.line(x, y + 2, x, 21, LEAF.dark)
      grid.set(x - 1, y + 4, LEAF.base)
      grid.ellipse(x, y, 1.6, 1.6, index % 3 === 0 ? '#f0a020' : index % 3 === 1 ? '#f0c040' : '#e86a2e')
      grid.set(x, y, '#7e4a12')
    }
    grid.line(26, 21, 27, 9, LEAF.light)
    grid.set(28, 10, LEAF.base)
  },
  hedge(grid) {
    // A square-clipped box hedge, darker underneath
    grid.rect(3, 8, 28, 29, (x, y) => {
      if ((x * 5 + y * 3) % 7 === 0) {
        return LEAF.light
      }
      if ((x * 3 + y * 7) % 11 === 0) {
        return LEAF.dark
      }
      return y > 24 || x > 24 ? LEAF.dark : x < 8 || y < 12 ? LEAF.light : LEAF.base
    })
    grid.rect(3, 29, 28, 31, '#3a2a1e')
  },
  veggies(grid) {
    // Three rows of greens in dark soil, with a carrot top and a cabbage
    grid.rect(1, 16, 30, 30, (x, y) => ((x + y) % 5 === 0 ? '#3a2416' : '#4e3220'))
    for (const row of [17, 22, 27]) {
      grid.rect(1, row + 3, 30, row + 3, '#2a1a10')
      for (let x = 3; x < 30; x += 5) {
        grid.polygon([[x, row + 2], [x + 2, row - 3], [x + 4, row + 2]], row === 22 ? LEAF.light : LEAF.base)
        grid.set(x + 2, row - 3, LEAF.light)
      }
    }
    grid.rect(14, 23, 15, 24, '#e8762e')
    grid.ellipse(25, 26, 3, 2.5, (x) => (x < 25 ? '#a8d888' : '#6aa85a'))
  },
  bench(grid) {
    // A slatted wooden garden bench with iron legs
    grid.rect(2, 8, 29, 9, lit(OAK, 2, 29))
    grid.rect(2, 11, 29, 12, lit(OAK, 2, 29))
    grid.rect(1, 17, 30, 19, lit(OAK, 1, 30))
    grid.rect(1, 20, 30, 21, lit(WOOD, 1, 30))
    for (const x of [3, 27]) {
      grid.rect(x, 6, x + 1, 30, lit(IRON, x, x + 1))
      grid.rect(x - 1, 29, x + 2, 30, IRON.dark)
    }
  },
  'lantern-post'(grid) {
    // A tall iron post with a glowing lantern and a little roof
    grid.rect(14, 12, 17, 29, lit(IRON, 14, 17))
    grid.rect(11, 29, 20, 31, IRON.dark)
    grid.rect(10, 4, 21, 11, IRON.dark)
    grid.rect(11, 5, 20, 10, (x) => (x < 14 ? '#fff4c8' : x < 18 ? '#ffd27a' : '#e8a84a'))
    grid.rect(15, 5, 16, 10, IRON.dark)
    grid.polygon([[8, 4], [15.5, 0], [23, 4]], lit(IRON, 8, 23))
    flame(grid, 13, 6, 3)
  },
  well(grid) {
    // A round stone well with a little roof, a crank, and a bucket
    grid.ellipse(15.5, 23, 12, 4, '#1a1418')
    grid.rect(4, 22, 27, 30, (x, y) => ((Math.floor(y / 3) + Math.floor(x / 5)) % 2 === 0 ? STONE.base : STONE.light))
    grid.ellipse(15.5, 30, 11.5, 2, STONE.dark)
    grid.ellipse(15.5, 22, 12, 3.5, (_x, y) => (y < 22 ? STONE.light : null))
    grid.ellipse(15.5, 22, 9, 2, '#14202a')
    for (const x of [5, 25]) {
      grid.rect(x, 6, x + 1, 22, lit(WOOD, x, x + 1))
    }
    grid.polygon([[2, 7], [15.5, 0], [29, 7], [27, 8], [4, 8]], (x) => (x < 15 ? RED.base : RED.dark))
    grid.rect(6, 11, 25, 11, WOOD.dark)
    grid.line(15, 11, 15, 16, IRON.base)
    grid.rect(13, 16, 17, 19, lit(WOOD, 13, 17))
  },
  'apple-tree'(grid) {
    // A small apple tree: a round canopy dotted with red apples on a short trunk
    grid.rect(14, 20, 17, 31, lit(WOOD, 14, 17))
    grid.line(17, 22, 21, 19, WOOD.base)
    grid.ellipse(15.5, 11, 13.5, 10.5, (x, y) => ((x * 5 + y * 3) % 9 === 0 ? LEAF.light : x + y < 20 ? LEAF.light : x + y > 34 ? LEAF.dark : LEAF.base))
    for (const [x, y] of [[8, 9], [20, 6], [24, 14], [12, 16], [17, 12], [6, 14]] as const) {
      grid.rect(x, y, x + 1, y + 1, RED.light)
      grid.set(x, y, '#ff8a6a')
    }
  },
  fountain(grid) {
    // A stone basin of water with a fish spouting in the middle
    grid.ellipse(15.5, 25, 14.5, 5, STONE.dark)
    grid.ellipse(15.5, 23, 14.5, 5, (x) => (x < 10 ? STONE.light : STONE.base))
    grid.ellipse(15.5, 22.5, 12, 3.5, (x, y) => ((x + y * 2) % 7 === 0 ? '#c8e8f4' : '#4a8ab4'))
    grid.rect(13, 12, 18, 22, lit(STONE, 13, 18))
    grid.ellipse(15.5, 11, 4, 2.5, lit(STONE, 12, 19))
    grid.polygon([[13, 9], [15.5, 4], [18, 9]], '#5a8aa8')
    grid.set(15, 6, '#14202a')
    for (const [x, y] of [[15, 2], [12, 4], [19, 4], [10, 8], [21, 8], [9, 13], [22, 13]] as const) {
      grid.set(x, y, '#a8d8f0')
    }
  },
  shield(grid) {
    // Two crossed swords behind a painted heater shield
    for (const [x0, y0, x1, y1] of [[2, 2, 29, 29], [29, 2, 2, 29]] as const) {
      grid.line(x0, y0, x1, y1, IRON.light)
      grid.line(x0 + (x0 < x1 ? 1 : -1), y0, x1, y1 - 1, IRON.base)
    }
    for (const [x, y] of [[3, 27], [28, 27]] as const) {
      grid.rect(x - 2, y - 2, x + 2, y + 2, GOLD.base)
      grid.rect(x - 1, y + 2, x + 1, y + 4, '#5e3e22')
    }
    grid.polygon([[7, 6], [24, 6], [24, 17], [15.5, 28], [7, 17]], (x, y) => (x < 15.5 === y < 15 ? lit(RED, 7, 24)(x) : '#e8e2d0'))
    grid.polygon([[7, 6], [24, 6], [24, 7], [7, 7]], GOLD.base)
    grid.ellipse(15.5, 15, 3, 3, lit(GOLD, 12, 19))
  },
}

export function paintFurniture(furnitureId: string): PixelGrid | null {
  const paint = PAINTERS[furnitureId]
  if (!paint) {
    return null
  }
  const grid = new PixelGrid(FURNITURE_SIZE, FURNITURE_SIZE)
  paint(grid)
  grid.outline()
  return grid
}
