import { useEffect, useMemo, useRef, useState } from 'react'
import './Kingdom.css'
import HeroRoom from './HeroRoom'
import ItemSprite from './ItemSprite'
import type { Hero } from './hero'
import { paintTownsperson } from './marketPixels'
import PixelArt from './PixelArt'
import { currentStreak, timesDone } from './streak'
import { villageNote, villagerRoute, villagersFor, type Villager } from './villagers'
import {
  BUILDING_LEVELS,
  FOOD_STORE_LIMIT,
  KINGDOM_SIZE,
  KINGDOM_TILE_COUNT,
  buildingBonuses,
  buildingLevel,
  buildingQuest,
  foodReady,
  placedBuildings,
  seededRandom,
  type PlacedBuilding,
} from './wares'

/** The road from the gate to the keep; never built on. */
const ROAD_TILES = new Set(['3,6', '3,4', '3,2'])

interface KingdomProps {
  hero: Hero
  today: string
  onVisitMerchant: () => void
  onCollectFood: () => void
  onBuyFurniture: (furnitureId: string) => void
  onPlaceFurniture: (furnitureId: string, roomId: string, spot: string) => void
  onStoreFurniture: (furnitureId: string) => void
  onBuildRoom: (roomId: string) => void
}

function Kingdom(props: KingdomProps) {
  const [view, setView] = useState<'map' | 'room'>('map')
  return (
    <div className="kingdom">
      <div className="view-switch" role="group" aria-label="Kingdom or your room">
        {(
          [
            ['map', 'Kingdom'],
            ['room', 'My room'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" className={`view-choice${view === id ? ' chosen' : ''}`} aria-pressed={view === id} onClick={() => setView(id)}>
            {label}
          </button>
        ))}
      </div>
      {view === 'map' ? (
        <KingdomMap {...props} />
      ) : (
        <HeroRoom
          hero={props.hero}
          onBuy={props.onBuyFurniture}
          onPlace={props.onPlaceFurniture}
          onStore={props.onStoreFurniture}
          onBuildRoom={props.onBuildRoom}
        />
      )}
    </div>
  )
}

/** A building's level, how often its quest has been done, and how far it is from the next level. */
function levelNote(questTimes: number): string {
  const { level } = buildingLevel(questTimes)
  const next = BUILDING_LEVELS.find((candidate) => candidate.level === level + 1)
  const done = `Level ${level}, built up by doing its quest ${questTimes} ${questTimes === 1 ? 'time' : 'times'}`
  return next ? `${done}. ${next.at - questTimes} more to reach level ${next.level}.` : `${done}. It can grow no grander.`
}

/** Where a tile's centre is on the map, as percentages across and down. */
const tileCentre = (column: number, row: number) => [((column + 0.5) / KINGDOM_SIZE) * 100, ((row + 0.5) / KINGDOM_SIZE) * 100] as const

/** How long a villager takes to walk from one stop on their loop to the next, in milliseconds. */
const STEP_MS = 4200

/** One villager, walking their loop round the kingdom; tap them to hear what they have to say. */
function WalkingVillager({ villager, builtTiles, onTap }: { villager: Villager; builtTiles: ReadonlySet<string>; onTap: () => void }) {
  const element = useRef<HTMLButtonElement>(null)
  const sprite = useMemo(() => paintTownsperson({ extra: villager.extra, cloak: villager.cloak }, 'day'), [villager])
  const route = useMemo(() => villagerRoute(villager, builtTiles), [villager, builtTiles])
  const [startX, startY] = tileCentre(...route[0])

  useEffect(() => {
    const walker = element.current
    if (!walker || route.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }
    // Walk each leg, pausing a moment at every stop, then round again to the first.
    const loop = [...route, route[0]]
    const keyframes = loop.flatMap(([column, row], index) => {
      const [x, y] = tileCentre(column, row)
      const at = index / (loop.length - 1)
      const pause = index < loop.length - 1 ? 0.25 / (loop.length - 1) : 0
      return [
        { left: `${x}%`, top: `${y}%`, offset: at },
        ...(pause ? [{ left: `${x}%`, top: `${y}%`, offset: at + pause }] : []),
      ]
    })
    const animation = walker.animate(keyframes, {
      duration: STEP_MS * (loop.length - 1),
      iterations: Infinity,
      // Each villager starts somewhere along their loop, so they don't all set off together.
      delay: -seededRandom(villager.id) * STEP_MS * (loop.length - 1),
    })
    return () => animation.cancel()
  }, [route, villager])

  return (
    <button
      ref={element}
      type="button"
      className="villager"
      style={{ left: `${startX}%`, top: `${startY}%` }}
      aria-label={`${villager.name} the ${villager.role}`}
      onClick={onTap}
    >
      <PixelArt grid={sprite} className="villager-sprite" />
    </button>
  )
}

function KingdomMap({ hero, today, onVisitMerchant, onCollectFood }: KingdomProps) {
  const [selected, setSelected] = useState<PlacedBuilding | Villager | null>(null)
  const buildings = placedBuildings(hero.holdings)
  const streakDays = currentStreak(hero.streak, hero.game, hero.plan).days
  const villagers = villagersFor(streakDays)
  /** How many times a building's quest has been done in all, which sets its level; null for one with no quest. */
  const questTimes = (itemId: string) => {
    const quest = buildingQuest(itemId)
    return quest ? timesDone(hero.streak, hero.game, quest) : null
  }
  const builtTiles = useMemo(() => new Set(placedBuildings(hero.holdings).map(({ tile }) => tile.join(','))), [hero.holdings])
  const byTile = new Map(buildings.map((building) => [building.tile.join(','), building]))
  const kingdomValue = buildings.reduce((total, building) => total + building.item.price, 0)
  const food = foodReady(hero.holdings, hero.streak.history, today)

  return (
    <div className="kingdom-map-view">
      <header className="kingdom-header">
        <h2>{hero.name}'s Kingdom</h2>
        <p className="kingdom-stats">
          {buildings.length} / {KINGDOM_TILE_COUNT} built · worth {kingdomValue} coins · food {hero.holdings.food} / {FOOD_STORE_LIMIT}
        </p>
        <p className="village-note">{villageNote(streakDays)}</p>
      </header>

      {food > 0 && (
        <div className="food-ready">
          <span>Your kingdom made {food} food. Your next siege takes up to 5.</span>
          <button type="button" className="button-primary" data-sfx onClick={onCollectFood}>
            Collect
          </button>
        </div>
      )}

      <div className="kingdom-map-area">
        <div className="kingdom-map" role="grid" aria-label="Kingdom map">
          {Array.from({ length: KINGDOM_SIZE }, (_, row) => (
            <div key={row} className="kingdom-row" role="row">
              {Array.from({ length: KINGDOM_SIZE }, (_, column) => {
                const key = `${column},${row}`
                const building = byTile.get(key)
                const isEdge = row === 0 || column === 0 || row === KINGDOM_SIZE - 1 || column === KINGDOM_SIZE - 1
                const tileClass = [
                  'tile',
                  isEdge ? 'tile-edge' : '',
                  ROAD_TILES.has(key) ? 'tile-road' : '',
                  building ? `tile-built icon-${building.item.id}` : '',
                  building && questTimes(building.item.id) !== null ? `tile-level-${buildingLevel(questTimes(building.item.id) ?? 0).level}` : '',
                  building && building === selected ? 'tile-selected' : '',
                ]
                  .filter(Boolean)
                  .join(' ')
                return building ? (
                  <button
                    key={key}
                    type="button"
                    role="gridcell"
                    className={tileClass}
                    aria-label={building.item.name}
                    onClick={() => setSelected(building)}
                  >
                    <ItemSprite itemId={building.item.id} className="tile-sprite" />
                    {questTimes(building.item.id) !== null && (
                      <span className="tile-level" aria-hidden="true">
                        {buildingLevel(questTimes(building.item.id) ?? 0).level}
                      </span>
                    )}
                  </button>
                ) : (
                  <div key={key} role="gridcell" className={tileClass} aria-label={key === '3,6' ? 'Gate' : 'Empty land'}>
                    {key === '3,6' && <span className="gate" aria-hidden="true" />}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
        <div className="villagers">
          {villagers.map((villager) => (
            <WalkingVillager key={villager.id} villager={villager} builtTiles={builtTiles} onTap={() => setSelected(villager)} />
          ))}
        </div>
      </div>

      {selected && 'line' in selected ? (
        <p className="kingdom-caption" aria-live="polite">
          <strong>
            {selected.name} the {selected.role}
          </strong>
          : “{selected.line}”
        </p>
      ) : buildings.length === 0 ? (
        <div className="kingdom-empty">
          <p>Your land is bare. Every quest you finish earns coins; spend them with the merchant to raise your kingdom.</p>
          <button type="button" className="button-primary" onClick={onVisitMerchant}>
            Visit the merchant
          </button>
        </div>
      ) : (
        <p className="kingdom-caption" aria-live="polite">
          {selected && 'item' in selected ? (
            <>
              <strong>{selected.item.name}</strong>: {selected.item.description}
              <span className="kingdom-bonus">
                Bonus: {buildingBonuses(selected.item, questTimes(selected.item.id) ?? 0).join('. ') || 'none, this one is just for show'}.
              </span>
              {questTimes(selected.item.id) !== null && <span className="kingdom-bonus">{levelNote(questTimes(selected.item.id) ?? 0)}</span>}
            </>
          ) : (
            'Tap a building to inspect it.'
          )}
        </p>
      )}
    </div>
  )
}

export default Kingdom
