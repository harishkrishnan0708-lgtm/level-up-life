import { describe, expect, it } from 'vitest'
import { finePerson, SENTRY_OUTFIT, type FineOutfit, type FinePose } from './fineFolk'

const POSES: readonly FinePose[] = ['stand', 'walk', 'dance', 'wave', 'clap', 'stretch', 'sit', 'lantern', 'lean', 'stir']
const FAIR_GOER: FineOutfit = { style: 'dress', skin: '#e8b890', hair: '#5a3a24', top: '#e8d8b8', bottom: '#a83a3a', headwear: 'kerchief', accent: '#3a6aaa' }

describe('background people at double detail', () => {
  it('fit inside their frame in every pose and stage of a walk, with nothing cut off', () => {
    for (const outfit of [FAIR_GOER, SENTRY_OUTFIT]) {
      for (const pose of POSES) {
        for (const frame of [0, 1, 2, 3]) {
          for (const [x, y, width] of finePerson(outfit, pose, frame)) {
            expect(x, `${outfit.style} ${pose} ${frame}`).toBeGreaterThan(-7.5)
            expect(x + width, `${outfit.style} ${pose} ${frame}`).toBeLessThan(7.5)
            expect(y, `${outfit.style} ${pose} ${frame}`).toBeGreaterThan(-21.5)
          }
        }
      }
    }
  })

  it('look different in each pose, and move their legs through a walk', () => {
    const print = (pose: FinePose, frame: number) => JSON.stringify(finePerson(FAIR_GOER, pose, frame))
    expect(new Set(POSES.map((pose) => print(pose, 0))).size).toBe(POSES.length)
    expect(new Set([0, 1, 2, 3].map((frame) => print('walk', frame))).size).toBe(4)
  })

  it('can be drawn bigger, nearer the viewer, with the same size of pixel and nothing cut off', () => {
    const top = (scale: number) => Math.min(...finePerson(SENTRY_OUTFIT, 'stand', 0, scale).map(([, y]) => y))
    expect(top(1.6)).toBeLessThan(top(1) * 1.5)
    for (const pose of POSES) {
      for (const [x, y, width, height] of finePerson(SENTRY_OUTFIT, pose, 0, 1.6)) {
        expect(height).toBe(0.5)
        expect(x).toBeGreaterThan(-7.5 * 1.6)
        expect(x + width).toBeLessThan(7.5 * 1.6)
        expect(y).toBeGreaterThan(-21.5 * 1.6)
      }
    }
  })
})
