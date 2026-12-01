import { describe, expect, it } from 'vitest'
import { newGame } from './game'
import { FURNITURE, ROOMS, buildRoom, buyFurniture, newHome, placeFurniture, roomSpots, sanitizeHome, spotOf, storeFurniture, suits, type HomeState, type RoomLayout } from './room'
import { paintFurniture, paintRoom, roomGeometry } from './roomPixels'

const rich = { ...newGame('2026-11-10'), coins: 100 }
const bedroom = ROOMS[0].id

describe('the hero’s home', () => {
  it('sells each piece once, for coins, and refuses when you can’t afford it', () => {
    const bought = buyFurniture(rich, newHome(), 'bed')!
    expect(bought.game.coins).toBe(60)
    expect(bought.home.owned).toEqual(['bed'])
    expect(buyFurniture(bought.game, bought.home, 'bed')).toBeNull()
    expect(buyFurniture({ ...rich, coins: 10 }, newHome(), 'fireplace')).toBeNull()
  })

  it('places furniture only in a free spot that suits it, and moves it when placed again', () => {
    const home: HomeState = { built: [], owned: ['bed', 'painting', 'rug'], rooms: {} }
    const withBed = placeFurniture(home, 'bed', bedroom, 'floor-0')!
    expect(spotOf(withBed, 'bed')).toEqual({ roomId: bedroom, spot: 'floor-0' })
    expect(placeFurniture(withBed, 'rug', bedroom, 'floor-0')).toBeNull()
    expect(placeFurniture(withBed, 'painting', bedroom, 'floor-1')).toBeNull()
    expect(placeFurniture(withBed, 'chair', bedroom, 'floor-1')).toBeNull()
    expect(placeFurniture(withBed, 'rug', 'no-such-room', 'floor-1')).toBeNull()
    const moved = placeFurniture(withBed, 'bed', bedroom, 'floor-15')!
    expect(spotOf(moved, 'bed')?.spot).toBe('floor-15')
    expect(moved.rooms[bedroom]['floor-0']).toBeUndefined()
  })

  it('stores furniture without losing it, so putting it back is free', () => {
    const home = placeFurniture({ built: [], owned: ['lamp'], rooms: {} }, 'lamp', bedroom, 'floor-2')!
    const stored = storeFurniture(home, 'lamp')
    expect(spotOf(stored, 'lamp')).toBeNull()
    expect(stored.owned).toContain('lamp')
    expect(placeFurniture(stored, 'lamp', bedroom, 'floor-3')).not.toBeNull()
  })

  it('keeps each piece in one room at a time, whatever room it’s in', () => {
    const twoRooms: HomeState = { built: ['upstairs'], owned: ['lamp', 'rug'], rooms: { [bedroom]: { 'floor-1': 'rug' }, upstairs: { 'floor-0': 'lamp' } } }
    expect(spotOf(twoRooms, 'lamp')).toEqual({ roomId: 'upstairs', spot: 'floor-0' })
    expect(spotOf(storeFurniture(twoRooms, 'lamp'), 'lamp')).toBeNull()
    expect(storeFurniture(twoRooms, 'lamp').rooms[bedroom]).toEqual({ 'floor-1': 'rug' })
  })

  it('is ready for other kinds of room: a garden suits outdoor pieces, and has no walls', () => {
    const garden: RoomLayout = { id: 'garden', name: 'Garden', kind: 'outdoor', floorSize: 5, wallSpots: 0, level: 6, price: 150 }
    expect(suits(FURNITURE.find(({ id }) => id === 'bed')!, garden)).toBe(false)
    expect(suits({ id: 'hedge', name: 'Hedge', price: 10, place: 'floor', description: '', kinds: ['outdoor'] }, garden)).toBe(true)
    expect(roomSpots(garden)).toHaveLength(25)
    const painted = paintRoom(garden)
    expect([painted.width, painted.height]).toEqual([roomGeometry(garden).width, roomGeometry(garden).height])
  })

  it('survives a reload, dropping anything damaged or unknown', () => {
    const home = placeFurniture({ built: [], owned: ['bed', 'banner'], rooms: {} }, 'banner', bedroom, 'wall-1')!
    expect(sanitizeHome(JSON.parse(JSON.stringify(home)))).toEqual(home)
    expect(
      sanitizeHome({ built: ['castle'], owned: ['bed', 'throne', 7], rooms: { [bedroom]: { 'floor-0': 'throne', 'wall-0': 'bed', 'floor-1': 'bed' }, attic: { 'floor-2': 'bed' } } }),
    ).toEqual({ built: [], owned: ['bed'], rooms: { [bedroom]: { 'floor-1': 'bed' } } })
  })

  it('opens new rooms by level, then sells them for coins, and only lets you decorate built rooms', () => {
    const home: HomeState = { built: [], owned: ['bench', 'lamp'], rooms: {} }
    const coins = { ...rich, coins: 200 }
    expect(buildRoom(coins, home, 'garden', 5)).toBeNull()
    expect(buildRoom({ ...coins, coins: 100 }, home, 'garden', 6)).toBeNull()
    expect(placeFurniture(home, 'bench', 'garden', 'floor-0')).toBeNull()
    const built = buildRoom(coins, home, 'garden', 6)!
    expect(built.game.coins).toBe(50)
    expect(buildRoom(built.game, built.home, 'garden', 6)).toBeNull()
    expect(placeFurniture(built.home, 'bench', 'garden', 'floor-0')).not.toBeNull()
    expect(placeFurniture(built.home, 'lamp', 'garden', 'floor-1')).toBeNull()
    expect(placeFurniture(built.home, 'bench', bedroom, 'floor-1')).toBeNull()
  })

  it('has art for every piece', () => {
    for (const piece of FURNITURE) {
      expect(paintFurniture(piece.id), piece.id).not.toBeNull()
    }
  })
})
