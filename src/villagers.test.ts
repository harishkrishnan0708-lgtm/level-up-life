import { describe, expect, it } from 'vitest'
import { VILLAGERS, villageNote, villagerRoute, villagersFor } from './villagers'
import { KINGDOM_SIZE } from './wares'

describe('villagers', () => {
  it('one moves in for each day of the streak, up to a full village', () => {
    expect(villagersFor(0)).toHaveLength(0)
    expect(villagersFor(1).map(({ name }) => name)).toEqual(['Mira'])
    expect(villagersFor(6)).toHaveLength(6)
    expect(villagersFor(400)).toHaveLength(VILLAGERS.length)
  })

  it('all wander off when the streak breaks', () => {
    expect(villagersFor(0)).toEqual([])
    expect(villageNote(0)).toContain('Finish today’s quests to welcome the first')
  })

  it('says who moves in next, and warns a full village it can still leave', () => {
    expect(villageNote(6)).toBe('6 villagers live here. Keep your streak tomorrow and Wynn the fisher moves in.')
    expect(villageNote(1)).toContain('1 villager lives here')
    expect(villageNote(VILLAGERS.length)).toContain('they’ll wander off')
  })

  it('walk a loop of open tiles inside the walls, never through a building', () => {
    const built = new Set(['2,2', '3,3', '4,4'])
    for (const villager of VILLAGERS) {
      const route = villagerRoute(villager, built)
      expect(route.length).toBeGreaterThan(0)
      for (const [column, row] of route) {
        expect(built.has(`${column},${row}`)).toBe(false)
        expect(column).toBeGreaterThan(0)
        expect(column).toBeLessThan(KINGDOM_SIZE - 1)
      }
    }
  })

  it('walk the same loop every time the map is opened', () => {
    const built = new Set(['1,1'])
    expect(villagerRoute(VILLAGERS[0], built)).toEqual(villagerRoute(VILLAGERS[0], built))
  })
})
