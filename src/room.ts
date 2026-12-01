import type { GameState } from './game'

/**
 * The hero's home: rooms decorated with furniture bought with coins, like a little Sims house. Furniture is only for
 * looks: it gives no XP or coin bonus, so decorating never becomes another stat to optimise. A home is a list of rooms
 * (see ROOMS), so new ones, like an upstairs or a garden, are added there.
 */

export type FurniturePlace = 'floor' | 'wall'

/** Indoor rooms have walls and a plank floor; outdoor ones, like a garden, are open ground with no walls. */
export type RoomKind = 'indoor' | 'outdoor'

export interface Furniture {
  id: string
  name: string
  price: number
  place: FurniturePlace
  description: string
  /** The kinds of room it suits; indoors only if not given. */
  kinds?: readonly RoomKind[]
}

export const FURNITURE: readonly Furniture[] = [
  { id: 'rug', name: 'Woven rug', price: 15, place: 'floor', description: 'Red and gold, and only a little moth-eaten.' },
  { id: 'chair', name: 'Oak chair', price: 15, place: 'floor', description: 'Somewhere to take your boots off.' },
  { id: 'plant', name: 'Potted fern', price: 15, place: 'floor', description: 'It needs water too. Drink from the Spring.' },
  { id: 'lamp', name: 'Oil lamp', price: 20, place: 'floor', description: 'A warm light for long evenings.' },
  { id: 'table', name: 'Trestle table', price: 25, place: 'floor', description: 'For maps, meals, and plotting.' },
  { id: 'chest', name: 'Iron-bound chest', price: 30, place: 'floor', description: 'Locked. You have the only key. Probably.' },
  { id: 'bed', name: 'Feather bed', price: 40, place: 'floor', description: 'Rest at the Hearth, in comfort.' },
  { id: 'bookshelf', name: 'Bookshelf', price: 45, place: 'floor', description: 'Histories, bestiaries, and one very boring ledger.' },
  { id: 'trophy', name: 'Trophy stand', price: 60, place: 'floor', description: 'A helm from every castle you’ve taken.' },
  { id: 'fireplace', name: 'Stone fireplace', price: 80, place: 'floor', description: 'The heart of any home.' },
  { id: 'banner', name: 'House banner', price: 25, place: 'wall', description: 'Your colours, indoors.' },
  { id: 'sconce', name: 'Candle sconce', price: 20, place: 'wall', description: 'Three candles that never quite agree.' },
  { id: 'painting', name: 'Painting', price: 35, place: 'wall', description: 'A stormy sea. The artist never saw one.' },
  { id: 'shield', name: 'Crossed swords', price: 40, place: 'wall', description: 'Old swords over an older shield.' },
  { id: 'flowerbed', name: 'Flower bed', price: 15, place: 'floor', kinds: ['outdoor'], description: 'Marigolds, mostly. And one stubborn weed.' },
  { id: 'hedge', name: 'Clipped hedge', price: 20, place: 'floor', kinds: ['outdoor'], description: 'Square, green, and very well behaved.' },
  { id: 'veggies', name: 'Vegetable patch', price: 25, place: 'floor', kinds: ['outdoor'], description: 'Eat a healthy meal, grown by your own hand.' },
  { id: 'bench', name: 'Garden bench', price: 25, place: 'floor', kinds: ['outdoor'], description: 'For watching the sun go down after a long day.' },
  { id: 'lantern-post', name: 'Lantern post', price: 30, place: 'floor', kinds: ['outdoor'], description: 'A warm light to find your way home by.' },
  { id: 'well', name: 'Stone well', price: 45, place: 'floor', kinds: ['outdoor'], description: 'Drink from the Spring, without the walk.' },
  { id: 'apple-tree', name: 'Apple tree', price: 50, place: 'floor', kinds: ['outdoor'], description: 'It will bear fruit. Eventually. Probably.' },
  { id: 'fountain', name: 'Fountain', price: 80, place: 'floor', kinds: ['outdoor'], description: 'A stone fish that spits, very elegantly.' },
]

export function furnitureById(id: string): Furniture | undefined {
  return FURNITURE.find((piece) => piece.id === id)
}

export function suits(piece: Furniture, room: RoomLayout): boolean {
  return (piece.kinds ?? ['indoor']).includes(room.kind)
}

/** One room of the home: an isometric box (or open plot) with a square floor and some spots along its back walls. */
export interface RoomLayout {
  id: string
  name: string
  kind: RoomKind
  /** Tiles along each side of the floor. */
  floorSize: number
  /** Spots along the back walls, split between the left wall and the right; outdoor rooms have none. */
  wallSpots: number
  /** The hero level a room opens at, and what it costs to build then. The first room is free from the start. */
  level: number
  price: number
  /** The walls' colours, left then right, for rooms that don't use the plaster of the bedroom. */
  walls?: readonly [string, string]
}

/** Every room a home can have, in the order they open. The first is the one every hero starts with. */
export const ROOMS: readonly RoomLayout[] = [
  { id: 'bedroom', name: 'Bedroom', kind: 'indoor', floorSize: 4, wallSpots: 4, level: 1, price: 0 },
  { id: 'upstairs', name: 'Upstairs', kind: 'indoor', floorSize: 3, wallSpots: 4, level: 4, price: 100, walls: ['#5e4430', '#6e5038'] },
  { id: 'garden', name: 'Garden', kind: 'outdoor', floorSize: 5, wallSpots: 0, level: 6, price: 150 },
]

export function roomById(id: string): RoomLayout | undefined {
  return ROOMS.find((room) => room.id === id)
}

/** A room's spots: `wall-0`… along the walls (the first half on the left), then `floor-0`… across the floor. */
export function roomSpots(room: RoomLayout): string[] {
  return [
    ...Array.from({ length: room.wallSpots }, (_, index) => `wall-${index}`),
    ...Array.from({ length: room.floorSize * room.floorSize }, (_, index) => `floor-${index}`),
  ]
}

/** A floor spot's tile, as a column and row running back from the front corner. */
export function floorTile(room: RoomLayout, spot: string): { column: number; row: number } {
  const index = Number(spot.split('-')[1])
  return { column: index % room.floorSize, row: Math.floor(index / room.floorSize) }
}

export function spotPlace(room: RoomLayout, spot: string): FurniturePlace | null {
  return roomSpots(room).includes(spot) ? (spot.startsWith('wall') ? 'wall' : 'floor') : null
}

export interface HomeState {
  /** Rooms built beyond the first, by id. */
  built: string[]
  /** Furniture the hero has bought, by id; each piece is bought once and stands in at most one room. */
  owned: string[]
  /** What stands where, by room id and then spot id. */
  rooms: Record<string, Record<string, string>>
}

export function newHome(): HomeState {
  return { built: [], owned: [], rooms: {} }
}

export function isRoomBuilt(home: HomeState, roomId: string): boolean {
  return roomId === ROOMS[0].id || home.built.includes(roomId)
}

export type RoomBuild = 'ok' | 'built' | 'unknown' | 'too-low' | 'too-poor'

export function checkRoomBuild(game: GameState, home: HomeState, roomId: string, heroLevel: number): RoomBuild {
  const room = roomById(roomId)
  if (!room) {
    return 'unknown'
  }
  if (isRoomBuilt(home, roomId)) {
    return 'built'
  }
  if (heroLevel < room.level) {
    return 'too-low'
  }
  return game.coins < room.price ? 'too-poor' : 'ok'
}

/** Builds a new room once the hero is high enough level, for its price in coins. */
export function buildRoom(game: GameState, home: HomeState, roomId: string, heroLevel: number): { game: GameState; home: HomeState } | null {
  if (checkRoomBuild(game, home, roomId, heroLevel) !== 'ok') {
    return null
  }
  return { game: { ...game, coins: game.coins - roomById(roomId)!.price }, home: { ...home, built: [...home.built, roomId] } }
}

/** Where a piece stands, or null if it's in storage. */
export function spotOf(home: HomeState, furnitureId: string): { roomId: string; spot: string } | null {
  for (const [roomId, placed] of Object.entries(home.rooms)) {
    const spot = Object.keys(placed).find((candidate) => placed[candidate] === furnitureId)
    if (spot) {
      return { roomId, spot }
    }
  }
  return null
}

export type FurniturePurchase = 'ok' | 'owned' | 'unknown' | 'too-poor'

export function checkFurniturePurchase(game: GameState, home: HomeState, furnitureId: string): FurniturePurchase {
  const piece = furnitureById(furnitureId)
  if (!piece) {
    return 'unknown'
  }
  if (home.owned.includes(furnitureId)) {
    return 'owned'
  }
  return game.coins < piece.price ? 'too-poor' : 'ok'
}

/** Buys a piece with coins. It starts in storage, ready to place. */
export function buyFurniture(game: GameState, home: HomeState, furnitureId: string): { game: GameState; home: HomeState } | null {
  if (checkFurniturePurchase(game, home, furnitureId) !== 'ok') {
    return null
  }
  return { game: { ...game, coins: game.coins - furnitureById(furnitureId)!.price }, home: { ...home, owned: [...home.owned, furnitureId] } }
}

/** Takes a piece out of whichever room it stands in. It stays owned, so putting it back is free. */
export function storeFurniture(home: HomeState, furnitureId: string): HomeState {
  const rooms = Object.fromEntries(
    Object.entries(home.rooms).map(([roomId, placed]) => [roomId, Object.fromEntries(Object.entries(placed).filter(([, id]) => id !== furnitureId))]),
  )
  return { ...home, rooms }
}

/** Puts an owned piece in a free spot that suits it, in any room, moving it there if it was already placed. */
export function placeFurniture(home: HomeState, furnitureId: string, roomId: string, spot: string): HomeState | null {
  const piece = furnitureById(furnitureId)
  const room = roomById(roomId)
  if (!piece || !room || !isRoomBuilt(home, roomId) || !home.owned.includes(furnitureId) || !suits(piece, room) || spotPlace(room, spot) !== piece.place || home.rooms[roomId]?.[spot]) {
    return null
  }
  const moved = storeFurniture(home, furnitureId)
  return { ...moved, rooms: { ...moved.rooms, [roomId]: { ...moved.rooms[roomId], [spot]: furnitureId } } }
}

/** Rebuilds a home from saved data, keeping only real furniture in real rooms, in spots that suit it. */
export function sanitizeHome(value: unknown): HomeState {
  if (typeof value !== 'object' || value === null) {
    return newHome()
  }
  const saved = value as Record<string, unknown>
  const owned = Array.isArray(saved.owned) ? [...new Set(saved.owned.filter((id): id is string => typeof id === 'string' && furnitureById(id) !== undefined))] : []
  const built = Array.isArray(saved.built) ? [...new Set(saved.built.filter((id): id is string => typeof id === 'string' && roomById(id) !== undefined && id !== ROOMS[0].id))] : []
  let home: HomeState = { built, owned, rooms: {} }
  if (typeof saved.rooms === 'object' && saved.rooms !== null) {
    for (const [roomId, placed] of Object.entries(saved.rooms)) {
      if (typeof placed !== 'object' || placed === null) {
        continue
      }
      for (const [spot, id] of Object.entries(placed)) {
        if (typeof id === 'string' && spotOf(home, id) === null) {
          home = placeFurniture(home, id, roomId, spot) ?? home
        }
      }
    }
  }
  return home
}
