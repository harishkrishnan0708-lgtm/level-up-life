import { describe, expect, it } from 'vitest'
import { characterLook, newCastState } from './cast'
import { DEFAULT_APPEARANCE, EYE_COLORS, HAIR_COLORS, HAIR_STYLES, HATS, HELD_ITEMS, OUTFIT_COLORS, OUTFIT_STYLES, RACES, SKIN_TONES, type Appearance } from './hero'
import { EXPRESSIONS, FIGURE_HEIGHT, FIGURE_WIDTH, POSES } from './heroPixels'
import type { PixelGrid } from './pixel'
import { hasStoryFigure, paintStoryFigure } from './storyFigures'

const RESTING = { expression: 'neutral' } as const
const fingerprint = (grid: PixelGrid) => grid.cells.join(',')
const MAIN_CAST = ['holt', 'brannoc', 'morwen', 'tamsin', 'gorrak', 'mordrake', 'aldric', 'mags', 'ysolde', 'ione', 'wren'] as const

function topRowIsEmpty(grid: PixelGrid): boolean {
  return Array.from({ length: grid.pixelWidth }, (_, x) => grid.pixel(x, 0)).every((cell) => cell === null)
}

describe('story figures in the three-quarter style', () => {
  it('are drawn for the hero and every costumed character in the cast', () => {
    const cast = newCastState()
    expect(hasStoryFigure({})).toBe(true)
    for (const who of MAIN_CAST) {
      expect(hasStoryFigure(characterLook(who, cast[who]).features), who).toBe(true)
    }
  })

  it('give each character a look of their own', () => {
    const cast = newCastState()
    const prints = MAIN_CAST.map((who) => {
      const { appearance, features } = characterLook(who, cast[who])
      return fingerprint(paintStoryFigure(appearance, 'stand', features, RESTING, 'left'))
    })
    expect(new Set(prints).size).toBe(MAIN_CAST.length)
  })

  it('fill the stage’s usual figure frame at double detail, with every hat and hairstyle fitting inside it', () => {
    const cast = newCastState()
    const looks = [
      ...MAIN_CAST.map((who) => characterLook(who, cast[who])),
      ...HATS.map(({ id }) => ({ appearance: { ...DEFAULT_APPEARANCE, hat: id }, features: {} })),
      ...HAIR_STYLES.map(({ id }) => ({ appearance: { ...DEFAULT_APPEARANCE, hairStyle: id }, features: {} })),
    ]
    for (const { appearance, features } of looks) {
      const figure = paintStoryFigure(appearance, 'cheer', features, RESTING, 'left')
      expect([figure.pixelWidth, figure.pixelHeight]).toEqual([FIGURE_WIDTH * 2, FIGURE_HEIGHT * 2])
      expect(topRowIsEmpty(figure), `${appearance.hat} ${appearance.hairStyle}`).toBe(true)
    }
  })

  it('face right as the exact mirror of facing left', () => {
    const left = paintStoryFigure(DEFAULT_APPEARANCE, 'point', {}, RESTING, 'left')
    const right = paintStoryFigure(DEFAULT_APPEARANCE, 'point', {}, RESTING, 'right')
    for (let y = 0; y < left.pixelHeight; y++) {
      for (let x = 0; x < left.pixelWidth; x++) {
        expect(right.pixel(left.pixelWidth - 1 - x, y)).toBe(left.pixel(x, y))
      }
    }
  })

  it('look different in every pose', () => {
    const prints = POSES.map((pose) => fingerprint(paintStoryFigure(DEFAULT_APPEARANCE, pose, {}, RESTING, 'left')))
    expect(new Set(prints).size).toBe(POSES.length)
  })

  it('show every expression, a blink, and a moving mouth', () => {
    for (const who of MAIN_CAST) {
      const { appearance, features } = characterLook(who, newCastState()[who])
      const faces = [...EXPRESSIONS.map((expression) => ({ expression })), { expression: 'neutral' as const, blinking: true }, { expression: 'neutral' as const, talking: true }]
      const prints = faces.map((face) => fingerprint(paintStoryFigure(appearance, 'stand', features, face, 'left')))
      expect(new Set(prints).size, who).toBe(faces.length)
    }
  })

  it('change with every one of the hero’s appearance options', () => {
    const options: { [Key in keyof Appearance]: readonly { id: string }[] } = {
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
    for (const [key, choices] of Object.entries(options)) {
      const prints = choices.map(({ id }) => fingerprint(paintStoryFigure({ ...DEFAULT_APPEARANCE, [key]: id }, 'stand', {}, RESTING, 'left')))
      expect(new Set(prints).size, key).toBe(choices.length)
    }
  })

  it('breathe: breathing in lifts the shoulders a pixel while the head and the feet stay still', () => {
    const out = paintStoryFigure(DEFAULT_APPEARANCE, 'stand', {}, RESTING, 'left')
    const breathingIn = paintStoryFigure(DEFAULT_APPEARANCE, 'stand', {}, { ...RESTING, inhaling: true }, 'left')
    const row = (grid: PixelGrid, y: number) => Array.from({ length: grid.pixelWidth }, (_, x) => grid.pixel(x, y)).join(',')
    const rows = (grid: PixelGrid, from: number, to: number) => Array.from({ length: to - from }, (_, index) => row(grid, from + index))
    // The head, at the top of the figure, is untouched; the shoulders below it move; the feet at the bottom are untouched.
    expect(rows(breathingIn, 0, 30)).toEqual(rows(out, 0, 30))
    expect(rows(breathingIn, 34, 50)).not.toEqual(rows(out, 34, 50))
    expect(rows(breathingIn, out.pixelHeight - 20, out.pixelHeight)).toEqual(rows(out, out.pixelHeight - 20, out.pixelHeight))
  })

  it('shift weight through in-between poses that differ from both stances they move between', () => {
    const relaxed = fingerprint(paintStoryFigure(DEFAULT_APPEARANCE, 'stand-relaxed', {}, RESTING, 'left'))
    const hips = fingerprint(paintStoryFigure(DEFAULT_APPEARANCE, 'stand-hips', {}, RESTING, 'left'))
    const halfway = fingerprint(paintStoryFigure(DEFAULT_APPEARANCE, 'stand-hips', {}, RESTING, 'left', { from: 'stand-relaxed', amount: 0.5 }))
    expect(halfway).not.toBe(relaxed)
    expect(halfway).not.toBe(hips)
    expect(fingerprint(paintStoryFigure(DEFAULT_APPEARANCE, 'stand-hips', {}, RESTING, 'left', { from: 'stand-relaxed', amount: 1 }))).toBe(hips)
  })

  it('glance back over the shoulder and down, each different from looking ahead', () => {
    for (const who of MAIN_CAST) {
      const { appearance, features } = characterLook(who, newCastState()[who])
      const gazes = (['ahead', 'back', 'down'] as const).map((gaze) => fingerprint(paintStoryFigure(appearance, 'stand', features, { ...RESTING, gaze }, 'left')))
      expect(new Set(gazes).size, who).toBe(3)
    }
  })
})
