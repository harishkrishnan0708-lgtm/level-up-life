import { describe, expect, it } from 'vitest'
import {
  DEFAULT_APPEARANCE,
  EYE_COLORS,
  HAIR_COLORS,
  HAIR_STYLES,
  HATS,
  HELD_ITEMS,
  OUTFIT_COLORS,
  OUTFIT_STYLES,
  RACES,
  SKIN_TONES,
  type Appearance,
  type Option,
} from './hero'
import { characterLook, newCastState } from './cast'
import { EXPRESSIONS, FIGURE_HEADROOM, FIGURE_HEIGHT, FIGURE_WIDTH, POSES, paintFigure } from './heroPixels'
import { BACKDROP_HEIGHT, BACKDROP_WIDTH, paintBackdrop, type BackdropTab } from './backdrops'
import { paintCrest } from './crestSprites'
import { paintItem } from './itemSprites'
import { MARKET_HEIGHT, MARKET_WIDTH, dayPhase, paintFarStreet, paintNearStreet, sunPosition } from './marketPixels'
import { paintPet } from './petSprites'
import { PETS } from './pets'
import { PixelGrid } from './pixel'
import { PRACTICE_RIVAL, RIVALS } from './raids'
import {
  HIGH_DETAIL,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  paintBoneDesert,
  paintBurnedGate,
  paintBurnedVillage,
  paintDungeon,
  paintElvenForest,
  paintHarrowFord,
  paintKeepCourtyard,
  paintMothHill,
  paintSaltRoad,
  paintVolcanoFortress,
  paintWarCircle,
} from './storyScenes'
import { paintStoryFigure, storyPortraitView } from './storyFigures'
import { SHOP_ITEMS } from './wares'

const OPTIONS: { [Key in keyof Appearance]: readonly Option[] } = {
  race: RACES,
  skin: SKIN_TONES,
  hairStyle: HAIR_STYLES,
  hairColor: HAIR_COLORS,
  eyes: EYE_COLORS,
  outfit: OUTFIT_STYLES,
  outfitColor: OUTFIT_COLORS,
  hat: HATS,
  heldItem: HELD_ITEMS,
}

const fingerprint = (grid: PixelGrid) => grid.cells.join(',')

/** The hero as the portrait shows them: standing, turned three-quarters, as in the story. */
const portraitFigure = (look: Appearance, facing: 'left' | 'right' = 'left') => paintStoryFigure(look, 'stand', {}, { expression: 'neutral' }, facing)

/** How many filled pixels a portrait's viewBox takes in, and its size. */
function framed(grid: PixelGrid, viewBox: string) {
  const [left, top, width, height] = viewBox.split(' ').map(Number)
  let filled = 0
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) {
      filled += grid.pixel(x, y) ? 1 : 0
    }
  }
  return { left, top, width, height, filled }
}

describe('the hero portrait', () => {
  const plain = fingerprint(portraitFigure(DEFAULT_APPEARANCE))

  it.each(Object.keys(OPTIONS) as (keyof Appearance)[])('visibly shows every %s option', (slot) => {
    for (const option of OPTIONS[slot]) {
      if (option.id !== DEFAULT_APPEARANCE[slot]) {
        const changed = fingerprint(portraitFigure({ ...DEFAULT_APPEARANCE, [slot]: option.id } as Appearance))
        expect(changed, `${slot}: ${option.id}`).not.toBe(plain)
      }
    }
  })

  it('turned right is the mirror image of turned left', () => {
    const [left, right] = [portraitFigure(DEFAULT_APPEARANCE), portraitFigure(DEFAULT_APPEARANCE, 'right')]
    for (let y = 0; y < left.pixelHeight; y++) {
      for (let x = 0; x < left.pixelWidth; x++) {
        expect(right.pixel(left.pixelWidth - 1 - x, y)).toBe(left.pixel(x, y))
      }
    }
  })

  it('frames the face as a square mostly filled with the hero, for every race and hat', () => {
    for (const race of RACES) {
      for (const hat of HATS) {
        const look = { ...DEFAULT_APPEARANCE, race: race.id, hat: hat.id } as Appearance
        const grid = portraitFigure(look)
        const view = framed(grid, storyPortraitView(look, grid, 'face', 'left'))
        expect(view.width, `${race.id} ${hat.id}`).toBe(view.height)
        expect(view.filled / (view.width * view.height), `${race.id} ${hat.id}`).toBeGreaterThan(0.3)
      }
    }
  })

  it('never cuts off a tall hat', () => {
    const look = { ...DEFAULT_APPEARANCE, hat: 'pointed' } as Appearance
    const grid = portraitFigure(look)
    const view = framed(grid, storyPortraitView(look, grid, 'face', 'left'))
    for (let x = 0; x < grid.pixelWidth; x++) {
      for (let y = 0; y < view.top; y++) {
        expect(grid.pixel(x, y), `hat at ${x},${y}`).toBeNull()
      }
    }
  })

  it('shows the whole hero, head to toe, in the full framing', () => {
    const grid = portraitFigure(DEFAULT_APPEARANCE)
    const view = framed(grid, storyPortraitView(DEFAULT_APPEARANCE, grid, 'full', 'left'))
    expect(view.filled).toBe(grid.cells.filter(Boolean).length)
  })
})

describe('full-body story figures', () => {
  it('stand at full height in every pose, and every pose looks different', () => {
    const fingerprints = POSES.map((pose) => {
      const grid = paintFigure(DEFAULT_APPEARANCE, pose)
      expect([grid.width, grid.height]).toEqual([FIGURE_WIDTH, FIGURE_HEIGHT])
      expect(grid.get(12, FIGURE_HEIGHT - 2), `${pose} has feet`).not.toBeNull()
      return fingerprint(grid)
    })
    expect(new Set(fingerprints).size).toBe(POSES.length)
  })

  it('show every appearance option', () => {
    const plain = fingerprint(paintFigure(DEFAULT_APPEARANCE, 'stand'))
    for (const slot of Object.keys(OPTIONS) as (keyof Appearance)[]) {
      for (const option of OPTIONS[slot]) {
        if (option.id !== DEFAULT_APPEARANCE[slot]) {
          expect(fingerprint(paintFigure({ ...DEFAULT_APPEARANCE, [slot]: option.id } as Appearance, 'stand')), `${slot}: ${option.id}`).not.toBe(plain)
        }
      }
    }
  })

  it('show every expression, a blink, and a moving mouth, changing only the face', () => {
    const face = (expression: (typeof EXPRESSIONS)[number], blinking = false, talking = false) =>
      paintFigure(DEFAULT_APPEARANCE, 'stand', {}, { expression, blinking, talking })
    const faces = [...EXPRESSIONS.map((expression) => face(expression)), face('neutral', true), face('neutral', false, true)]
    expect(new Set(faces.map(fingerprint)).size).toBe(faces.length)
    const belowTheChin = (grid: PixelGrid) => grid.cells.slice((FIGURE_HEADROOM + 22) * FIGURE_WIDTH).join(',')
    for (const grid of faces) {
      expect(belowTheChin(grid)).toBe(belowTheChin(faces[0]))
    }
  })

  it('draw at double detail with finer pixels, not as an enlarged copy, for scenes painted at double detail', () => {
    const appearance = { ...DEFAULT_APPEARANCE, heldItem: 'none' as const }
    const fine = paintFigure(appearance, 'stand-relaxed', {}, undefined, 'front', 2)
    expect([fine.pixelWidth, fine.pixelHeight]).toEqual([FIGURE_WIDTH * 2, FIGURE_HEIGHT * 2])
    // An enlarged copy would be made of 2×2 blocks of one colour; a finer drawing splits many of them.
    let splitBlocks = 0
    for (let y = 0; y < fine.pixelHeight; y += 2) {
      for (let x = 0; x < fine.pixelWidth; x += 2) {
        const block = [fine.pixel(x, y), fine.pixel(x + 1, y), fine.pixel(x, y + 1), fine.pixel(x + 1, y + 1)]
        if (new Set(block).size > 1) {
          splitBlocks++
        }
      }
    }
    expect(splitBlocks).toBeGreaterThan(150)
  })

  it('give Holt a readable mood even though his moustache hides his mouth', () => {
    const { appearance, features } = characterLook('holt', newCastState().holt)
    const neutral = fingerprint(paintFigure(appearance, 'stand', features))
    for (const expression of EXPRESSIONS.filter((expression) => expression !== 'neutral')) {
      expect(fingerprint(paintFigure(appearance, 'stand', features, { expression })), expression).not.toBe(neutral)
    }
  })
})

describe('pet sprites', () => {
  it('exist for every pet, and every pet looks different', () => {
    const fingerprints = PETS.map((pet) => {
      const grid = paintPet(pet.id)
      expect(grid, pet.id).not.toBeNull()
      expect(grid!.cells.filter(Boolean).length, pet.id).toBeGreaterThan(60)
      return fingerprint(grid!)
    })
    expect(new Set(fingerprints).size).toBe(PETS.length)
  })
})

describe('shop item sprites', () => {
  it('exist for every item and building, and every one looks different', () => {
    const fingerprints = SHOP_ITEMS.map((item) => {
      const grid = paintItem(item.id)
      expect(grid, item.id).not.toBeNull()
      expect(grid!.cells.filter(Boolean).length, item.id).toBeGreaterThan(50)
      return fingerprint(grid!)
    })
    expect(new Set(fingerprints).size).toBe(SHOP_ITEMS.length)
  })
})

describe('rival insignia', () => {
  it('exist for every rival, and every one looks different', () => {
    const rivals = [...RIVALS, PRACTICE_RIVAL]
    const fingerprints = rivals.map((rival) => {
      const grid = paintCrest(rival.id)
      expect(grid, rival.id).not.toBeNull()
      return fingerprint(grid!)
    })
    expect(new Set(fingerprints).size).toBe(rivals.length)
  })
})

it('draws lines with fractional ends instead of looping forever', () => {
  const grid = new PixelGrid(8)
  grid.line(0.4, 0, 5.6, 3.3, '#fff')
  expect(grid.get(6, 3)).toBe('#fff')
})

describe('tab backdrops', () => {
  const tabs: BackdropTab[] = ['quests', 'kingdom', 'war', 'pets']

  it('fill the whole screen for every tab at every time of day', () => {
    for (const tab of tabs) {
      for (const [phase, hour] of [['dawn', 6], ['day', 12], ['dusk', 19], ['night', 23]] as const) {
        const grid = paintBackdrop(tab, phase, hour)
        expect([grid.width, grid.height]).toEqual([BACKDROP_WIDTH, BACKDROP_HEIGHT])
        expect(grid.cells.every(Boolean), `${tab} at ${phase}`).toBe(true)
      }
    }
  })

  it('give every tab a different place', () => {
    expect(new Set(tabs.map((tab) => fingerprint(paintBackdrop(tab, 'night', 23)))).size).toBe(tabs.length)
  })
})

describe('the night market', () => {
  it('fills the whole sky and street, with no holes', () => {
    const far = paintFarStreet()
    expect([far.width, far.height]).toEqual([MARKET_WIDTH, MARKET_HEIGHT])
    expect(far.cells.every(Boolean)).toBe(true)
  })

  it('follows the clock through dawn, day, dusk, and night', () => {
    expect([3, 6, 9, 13, 17, 19, 22].map(dayPhase)).toEqual(['night', 'dawn', 'day', 'day', 'day', 'dusk', 'night'])
  })

  it('moves the sun from left to right, highest around noon', () => {
    const [morning, noon, evening] = [8, 12, 17].map(sunPosition)
    expect(morning[0]).toBeLessThan(noon[0])
    expect(noon[0]).toBeLessThan(evening[0])
    expect(noon[1]).toBeLessThan(morning[1])
    expect(noon[1]).toBeLessThan(evening[1])
  })

  it('has a brighter sky by day than by night', () => {
    const brightness = (color: string | null) => [1, 3, 5].reduce((sum, start) => sum + parseInt(color!.slice(start, start + 2), 16), 0)
    expect(brightness(paintFarStreet('day', 12).get(1, 1))).toBeGreaterThan(brightness(paintFarStreet('night').get(1, 1)) + 200)
  })

  it('frames the stall with matching houses on both sides', () => {
    const near = paintNearStreet()
    const row = 150 * near.detail
    for (let x = 0; x < 39 * near.detail; x++) {
      expect(near.pixel(near.pixelWidth - 1 - x, row), `pixel ${x}`).toBe(near.pixel(x, row))
    }
  })
})

describe('story backgrounds', () => {
  const painters = { paintDungeon, paintElvenForest, paintVolcanoFortress, paintBoneDesert, paintSaltRoad, paintBurnedGate, paintHarrowFord, paintKeepCourtyard, paintBurnedVillage, paintMothHill, paintWarCircle }

  it('fill the whole stage, and every place looks different', () => {
    const scenes = Object.values(painters).map((paint) => paint())
    for (const scene of scenes) {
      // Some scenes are painted at double resolution for finer detail; all keep the same shape.
      expect([SCENE_WIDTH, SCENE_WIDTH * HIGH_DETAIL]).toContain(scene.width)
      expect(scene.height * SCENE_WIDTH).toBe(scene.width * SCENE_HEIGHT)
      expect(scene.cells.every((cell) => cell !== null)).toBe(true)
    }
    expect(new Set(scenes.map(fingerprint)).size).toBe(scenes.length)
  })
})

describe('story figures turning and kneeling', () => {
  const topOfHead = (grid: PixelGrid) => grid.cells.findIndex((cell) => cell !== null) / FIGURE_WIDTH
  const flipped = (grid: PixelGrid) => {
    const rows = []
    for (let y = 0; y < grid.height; y++) {
      rows.push(grid.cells.slice(y * grid.width, (y + 1) * grid.width).reverse())
    }
    return rows.flat().join(',')
  }

  it('turn to either side as mirror images of each other, and differ from facing front', () => {
    const left = paintFigure(DEFAULT_APPEARANCE, 'talk', {}, undefined, 'left')
    const right = paintFigure(DEFAULT_APPEARANCE, 'talk', {}, undefined, 'right')
    expect(flipped(left)).toBe(right.cells.join(','))
    expect(fingerprint(right)).not.toBe(fingerprint(paintFigure(DEFAULT_APPEARANCE, 'talk')))
  })

  it('sink lower when kneeling, in armour or a robe', () => {
    for (const outfit of ['armor', 'robe'] as const) {
      const appearance = { ...DEFAULT_APPEARANCE, outfit }
      const standing = topOfHead(paintFigure(appearance, 'stand'))
      expect(Math.floor(topOfHead(paintFigure(appearance, 'kneel'))), outfit).toBeGreaterThan(Math.floor(standing) + 2)
    }
  })
})
