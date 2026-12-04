import type { TownspersonExtra } from './marketPixels'
import { KINGDOM_SIZE, seededRandom } from './wares'

/**
 * Villagers who move into the hero's kingdom while they keep their streak: one for each day of it, up to a full
 * village. If the streak breaks, they wander off, and come back as a new streak grows.
 */

export interface Villager {
  id: string
  name: string
  role: string
  cloak: string
  extra: TownspersonExtra
  /** What they say when tapped: a little cheer for the hero's habits. */
  line: string
}

/** Everyone who can live in the kingdom, in the order they move in. */
export const VILLAGERS: readonly Villager[] = [
  { id: 'mira', name: 'Mira', role: 'baker', cloak: '#a8503a', extra: 'basket', line: 'Fresh bread every morning, as long as you keep training!' },
  { id: 'tobin', name: 'Tobin', role: 'woodcutter', cloak: '#4a6a3a', extra: 'staff', line: 'Heard you lifted today. My axe arm is jealous.' },
  { id: 'elsa', name: 'Elsa', role: 'herbalist', cloak: '#6a7a4a', extra: 'basket', line: 'Water, sleep, and greens. That’s my whole secret.' },
  { id: 'bram', name: 'Bram', role: 'blacksmith', cloak: '#3a3a44', extra: 'none', line: 'A strong kingdom needs a strong ruler. Keep at it!' },
  { id: 'nell', name: 'Nell', role: 'shepherd', cloak: '#c8b88a', extra: 'staff', line: 'My sheep walk ten miles a day. You can manage to class.' },
  { id: 'osric', name: 'Osric', role: 'scribe', cloak: '#3a4a6a', extra: 'none', line: 'I write down every day you keep. It’s a long scroll now.' },
  { id: 'wynn', name: 'Wynn', role: 'fisher', cloak: '#4a7a8a', extra: 'basket', line: 'Early to bed, early to the river. Works for heroes too.' },
  { id: 'hilde', name: 'Hilde', role: 'brewer', cloak: '#8a6a2a', extra: 'none', line: 'Drink your water first. Then come see me.' },
  { id: 'pip', name: 'Pip', role: 'stable boy', cloak: '#7a4a6a', extra: 'none', line: 'I raced the horses round the walls! Want to race tomorrow?' },
  { id: 'agnes', name: 'Agnes', role: 'weaver', cloak: '#6a3a5a', extra: 'basket', line: 'One thread a day makes a whole cloak, given time.' },
  { id: 'dunstan', name: 'Dunstan', role: 'old soldier', cloak: '#5a4a3a', extra: 'staff', line: 'In my day we trained every morning. Glad someone still does.' },
  { id: 'rowan', name: 'Rowan', role: 'minstrel', cloak: '#a83a5a', extra: 'none', line: 'I’m writing a song about your streak. It keeps getting longer.' },
]

/** Who lives in the kingdom for a streak this many days long. */
export function villagersFor(streakDays: number): readonly Villager[] {
  return VILLAGERS.slice(0, Math.max(0, Math.min(VILLAGERS.length, Math.floor(streakDays))))
}

/** A short line about the village for the Kingdom tab: how many live there, and who comes next. */
export function villageNote(streakDays: number): string {
  const count = villagersFor(streakDays).length
  if (count === 0) {
    return 'Villagers move in while you keep a streak. Finish today’s quests to welcome the first.'
  }
  if (count === VILLAGERS.length) {
    return `All ${count} villagers live here. Keep your streak or they’ll wander off.`
  }
  const next = VILLAGERS[count]
  return `${count} ${count === 1 ? 'villager lives' : 'villagers live'} here. Keep your streak tomorrow and ${next.name} the ${next.role} moves in.`
}

/** A tile on the kingdom map, as column and row. */
export type Tile = readonly [number, number]

/**
 * The loop a villager walks around the kingdom: a few open tiles (not built on, not the outer edge), visited in turn
 * and back to the first. The same villager always walks the same loop until the kingdom changes.
 */
export function villagerRoute(villager: Villager, builtTiles: ReadonlySet<string>): Tile[] {
  const open: Tile[] = []
  for (let row = 1; row < KINGDOM_SIZE - 1; row++) {
    for (let column = 1; column < KINGDOM_SIZE - 1; column++) {
      if (!builtTiles.has(`${column},${row}`)) {
        open.push([column, row])
      }
    }
  }
  // With nowhere open inside the walls, they walk the road in from the gate.
  const choices = open.length > 0 ? open : [[3, KINGDOM_SIZE - 1] as const]
  const stops = Math.min(4, choices.length)
  const route: Tile[] = []
  for (let stop = 0; stop < stops; stop++) {
    const pick = choices[Math.floor(seededRandom(`${villager.id}:${stop}`) * choices.length)]
    if (!route.some(([column, row]) => column === pick[0] && row === pick[1])) {
      route.push(pick)
    }
  }
  return route
}
