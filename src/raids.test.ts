import { describe, expect, it } from 'vitest'
import { newGame } from './game'
import { newQuestPlan, questsOn } from './questPlan'
import { newWarRecord, raidReadiness } from './raids'

const TODAY = '2026-10-28'

describe('opening the War', () => {
  it('is open to a brand-new hero: their army marches on the first day they finish their quests', () => {
    const fresh = newGame(TODAY)
    expect(raidReadiness(fresh, newWarRecord(), TODAY)).toBe('quests-unfinished')
    const allDone = { ...fresh, completedQuestIds: questsOn(newQuestPlan(), TODAY).map(({ id }) => id) }
    expect(allDone.totalXp).toBe(0)
    expect(raidReadiness(allDone, newWarRecord(), TODAY)).toBe('ready')
  })
})
