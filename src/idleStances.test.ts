import { describe, expect, it } from 'vitest'
import { FIDGETS, IDLE_STANCES, isStanding, nextStance } from './idleStances'
import type { Actor } from './story'

const ACTORS = Object.keys(IDLE_STANCES) as Actor[]

describe('idle stances', () => {
  it('gives every character more than one way to stand, so they always have somewhere to shift', () => {
    for (const actor of ACTORS) {
      expect(new Set(IDLE_STANCES[actor]).size).toBeGreaterThan(1)
    }
  })

  it('always shifts a character into a different stance of their own', () => {
    for (const actor of ACTORS) {
      for (const current of IDLE_STANCES[actor]) {
        for (const roll of [0, 0.5, 0.99]) {
          const next = nextStance(actor, current, () => roll)
          expect(next).not.toBe(current)
          expect(IDLE_STANCES[actor]).toContain(next)
        }
      }
    }
  })

  it('treats only plain standing as something to shift out of', () => {
    expect(isStanding('stand')).toBe(true)
    expect(isStanding('stand-hips')).toBe(true)
    expect(isStanding('arms-crossed')).toBe(false)
    expect(isStanding('kneel')).toBe(false)
  })

  it('gives every character drawn in the new style a fidget of their own, something other than just standing', () => {
    for (const actor of ACTORS) {
      const fidget = FIDGETS[actor]
      if (actor === 'wick') {
        expect(fidget).toBeNull()
      } else {
        expect(fidget, actor).not.toBeNull()
        expect(isStanding(fidget ?? 'stand'), actor).toBe(false)
      }
    }
  })
})
