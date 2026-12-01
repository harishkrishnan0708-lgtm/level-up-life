import { useMemo, useRef, useState, type PointerEvent } from 'react'
import './HeroRoom.css'
import type { Hero } from './hero'
import PixelArt from './PixelArt'
import { levelProgress } from './game'
import { FURNITURE, ROOMS, floorTile, furnitureById, isRoomBuilt, roomSpots, spotOf, spotPlace, suits, type Furniture, type FurniturePlace, type RoomLayout } from './room'
import { FURNITURE_DRAWN, TILE_HEIGHT, TILE_WIDTH, paintFurniture, paintRoom, roomGeometry, tileCenter } from './roomPixels'

/** The walls rise at the same slope as the floor's edges, so wall pieces lean to match. */
const WALL_SLANT = (Math.atan(TILE_HEIGHT / TILE_WIDTH) * 180) / Math.PI

/** Where a piece's sprite sits in a room, and how deep in it is, so nearer things are drawn over farther ones. */
function spotLayout(room: RoomLayout, spot: string) {
  const { width, height, backCorner, half } = roomGeometry(room)
  // Positions are percentages of the painted room, so it scales to any screen.
  const place = (x: number, y: number, w: number, h: number) => ({
    left: `${(x / width) * 100}%`,
    top: `${(y / height) * 100}%`,
    width: `${(w / width) * 100}%`,
    height: `${(h / height) * 100}%`,
  })
  if (spotPlace(room, spot) === 'wall') {
    // The first half of the wall spots run along the left wall, far to near; the rest along the right, near to far.
    const index = Number(spot.split('-')[1])
    const perSide = Math.ceil(room.wallSpots / 2)
    const side = index < perSide ? -1 : 1
    const step = index < perSide ? perSide - 1 - index : index - perSide
    const along = half * ((step + 0.5) / perSide)
    const x = backCorner[0] + side * along
    const y = backCorner[1] + along / 2 - 26
    return { style: { ...place(x - FURNITURE_DRAWN / 2, y - FURNITURE_DRAWN / 2, FURNITURE_DRAWN, FURNITURE_DRAWN), transform: `skewY(${side * WALL_SLANT}deg)` }, depth: -1 }
  }
  const { column, row } = floorTile(room, spot)
  const [x, y] = tileCenter(room, column, row)
  return {
    style: place(x - FURNITURE_DRAWN / 2, y + 5 - FURNITURE_DRAWN, FURNITURE_DRAWN, FURNITURE_DRAWN),
    tile: place(x - TILE_WIDTH / 2, y - TILE_HEIGHT / 2, TILE_WIDTH, TILE_HEIGHT),
    depth: column + row,
  }
}

/** A drag that has moved at least this many screen pixels is a drag; anything less is a tap. */
const DRAG_THRESHOLD = 6

interface Drag {
  furnitureId: string
  pointerId: number
  startX: number
  startY: number
  x: number
  y: number
  moved: boolean
  /** How big the piece's picture is on screen, so it follows the pointer at the size it will be in the room. */
  size: number
}

/** The drop target under the pointer: a free spot in the room, the storage tray, or nothing. */
function dropTargetAt(x: number, y: number): { spot: string } | { store: true } | null {
  for (const element of document.elementsFromPoint(x, y)) {
    const target = element as HTMLElement
    if (target.dataset.spot) {
      return { spot: target.dataset.spot }
    }
    if (target.dataset.store) {
      return { store: true }
    }
  }
  return null
}

/** The floor's tile lines in both directions, drawn clear and white while a piece is being placed or dragged. */
function BuildGrid({ room }: { room: RoomLayout }) {
  const { width, height, backCorner } = roomGeometry(room)
  const corner = (column: number, row: number) => [backCorner[0] + (column - row) * (TILE_WIDTH / 2), backCorner[1] + (column + row) * (TILE_HEIGHT / 2)] as const
  const lines = Array.from({ length: room.floorSize + 1 }, (_, step) => [
    [corner(step, 0), corner(step, room.floorSize)],
    [corner(0, step), corner(room.floorSize, step)],
  ]).flat()
  return (
    <svg className="build-grid" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {lines.map(([[x1, y1], [x2, y2]]) => (
        <line key={`${x1},${y1},${x2},${y2}`} x1={x1} y1={y1} x2={x2} y2={y2} />
      ))}
    </svg>
  )
}

function FurnitureSprite({ furnitureId, label }: { furnitureId: string; label?: string }) {
  const grid = useMemo(() => paintFurniture(furnitureId), [furnitureId])
  return grid ? <PixelArt grid={grid} className="furniture-sprite" label={label} /> : null
}

interface HeroRoomProps {
  hero: Hero
  onBuy: (furnitureId: string) => void
  onPlace: (furnitureId: string, roomId: string, spot: string) => void
  onStore: (furnitureId: string) => void
  onBuildRoom: (roomId: string) => void
}

/** The hero's home: buy furniture with coins, then place, move, or store it, in whichever room is open. */
function HeroRoom({ hero, onBuy, onPlace, onStore, onBuildRoom }: HeroRoomProps) {
  const { home } = hero
  const [roomId, setRoomId] = useState(ROOMS[0].id)
  const room = ROOMS.find(({ id }) => id === roomId) ?? ROOMS[0]
  const placed = home.rooms[room.id] ?? {}
  const built = isRoomBuilt(home, room.id)
  const heroLevel = levelProgress(hero.game.totalXp).level
  const background = useMemo(() => paintRoom(room), [room])
  const { width, height } = roomGeometry(room)
  /** A piece waiting for the player to tap where it goes. */
  const [placing, setPlacing] = useState<Furniture | null>(null)
  /** A piece being dragged, from the room or from storage. */
  const [drag, setDrag] = useState<Drag | null>(null)
  const scene = useRef<HTMLDivElement>(null)
  const dragged = drag?.moved ? furnitureById(drag.furnitureId) : undefined
  const choosing = placing ?? dragged ?? null
  const spots = roomSpots(room)
  const freeSpots = choosing ? spots.filter((spot) => spotPlace(room, spot) === choosing.place && !placed[spot]) : []
  const stored = home.owned.map(furnitureById).filter((piece): piece is Furniture => piece !== undefined && suits(piece, room) && spotOf(home, piece.id) === null)
  const hovered = drag?.moved ? dropTargetAt(drag.x, drag.y) : null

  function startPlacing(piece: Furniture) {
    setPlacing(piece)
  }

  /** Tapping a placed piece picks it up, so the next tap on a glowing spot moves it; tapping it again puts it down. */
  function tapPlaced(furnitureId: string) {
    setPlacing(placing?.id === furnitureId ? null : (furnitureById(furnitureId) ?? null))
  }

  // Dragging: the piece follows the finger or mouse; letting go over a glowing spot moves it there, over the storage
  // tray stores it, and anywhere else snaps it back. A press that barely moves is a tap.
  function pressPiece(event: PointerEvent<HTMLElement>, furnitureId: string) {
    event.currentTarget.setPointerCapture(event.pointerId)
    const size = ((scene.current?.getBoundingClientRect().width ?? 0) * FURNITURE_DRAWN) / width
    setDrag({ furnitureId, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY, moved: false, size })
  }

  function movePiece(event: PointerEvent<HTMLElement>) {
    if (!drag || event.pointerId !== drag.pointerId) {
      return
    }
    const moved = drag.moved || Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > DRAG_THRESHOLD
    setDrag({ ...drag, x: event.clientX, y: event.clientY, moved })
    if (moved) {
      setPlacing(null)
    }
  }

  function dropPiece(event: PointerEvent<HTMLElement>, onTap: () => void) {
    if (!drag || event.pointerId !== drag.pointerId) {
      return
    }
    setDrag(null)
    if (!drag.moved) {
      onTap()
      return
    }
    const target = dropTargetAt(event.clientX, event.clientY)
    if (target && 'spot' in target && freeSpots.includes(target.spot)) {
      onPlace(drag.furnitureId, room.id, target.spot)
    } else if (target && 'store' in target && spotOf(home, drag.furnitureId)) {
      onStore(drag.furnitureId)
    }
  }

  const groups: [FurniturePlace, string][] = [
    ['floor', 'For the floor'],
    ['wall', 'For the wall'],
  ]
  const shown = FURNITURE.filter((piece) => suits(piece, room) && (piece.place === 'floor' || room.wallSpots > 0))

  return (
    <div className="hero-room">
      {ROOMS.length > 1 && (
        <div className="room-tabs" role="group" aria-label="Rooms">
          {ROOMS.map(({ id, name, level }) => (
            <button
              key={id}
              type="button"
              className={`room-tab${id === room.id ? ' chosen' : ''}`}
              aria-pressed={id === room.id}
              onClick={() => {
                setRoomId(id)
                setPlacing(null)
              }}
            >
              {name}
              {!isRoomBuilt(home, id) && <span className="room-tab-lock">{heroLevel >= level ? 'Build' : `Lv ${level}`}</span>}
            </button>
          ))}
        </div>
      )}
      {!built && (
        <div className="room-unbuilt">
          <p>
            {heroLevel < room.level
              ? `Your ${room.name.toLowerCase()} opens at level ${room.level}. You’re level ${heroLevel}: keep up your quests!`
              : `You’re ready to build your ${room.name.toLowerCase()}.`}
          </p>
          {heroLevel >= room.level && (
            <button type="button" className="button-primary" disabled={hero.game.coins < room.price} data-sfx onClick={() => onBuildRoom(room.id)}>
              Build it for <span className="coin-icon" aria-hidden="true" /> {room.price}
            </button>
          )}
          {heroLevel >= room.level && hero.game.coins < room.price && <p className="room-unbuilt-hint">You have {hero.game.coins} coins.</p>}
        </div>
      )}
      <div ref={scene} className={`room-scene${built ? '' : ' unbuilt'}`} style={{ aspectRatio: `${width} / ${height}` }}>
        <PixelArt grid={background} className="room-background" label={`${hero.name}’s ${room.name.toLowerCase()}`} />
        {/* Glowing spots go under the furniture, so nothing standing in front is tinted. */}
        {freeSpots.map((spot) => {
          const layout = spotLayout(room, spot)
          return (
            <button
              key={spot}
              type="button"
              className={`room-spot free${layout.tile ? ' tile' : ''}${hovered && 'spot' in hovered && hovered.spot === spot ? ' hovered' : ''}`}
              style={layout.tile ?? layout.style}
              data-spot={spot}
              aria-label="Put it here"
              onClick={() => {
                if (placing) {
                  onPlace(placing.id, room.id, spot)
                  setPlacing(null)
                }
              }}
            />
          )
        })}
        {/* The grid sits over the glow so its lines stay clear, and under the furniture so pieces stay whole. */}
        {choosing && choosing.place === 'floor' && <BuildGrid room={room} />}
        {spots
          .filter((spot) => placed[spot])
          .sort((first, second) => spotLayout(room, first).depth - spotLayout(room, second).depth)
          .map((spot) => {
            const furnitureId = placed[spot]
            const name = furnitureById(furnitureId)?.name ?? ''
            return (
              <button
                key={spot}
                type="button"
                className={`room-spot placed draggable${placing?.id === furnitureId ? ' selected' : ''}${drag?.moved && drag.furnitureId === furnitureId ? ' lifted' : ''}`}
                style={spotLayout(room, spot).style}
                aria-label={`${name}: drag, or tap then tap a spot, to move it`}
                onPointerDown={(event) => pressPiece(event, furnitureId)}
                onPointerMove={movePiece}
                onPointerUp={(event) => dropPiece(event, () => tapPlaced(furnitureId))}
                onPointerCancel={() => setDrag(null)}
                // A keyboard press (Enter or Space) clicks without any pointer, so it gets the tap's options too.
                onClick={(event) => event.detail === 0 && tapPlaced(furnitureId)}
              >
                <FurnitureSprite furnitureId={furnitureId} />
              </button>
            )
          })}
      </div>

      {drag?.moved && (
        <div className="drag-ghost" style={{ left: drag.x - drag.size / 2, top: drag.y - drag.size, width: drag.size, height: drag.size }} aria-hidden="true">
          <FurnitureSprite furnitureId={drag.furnitureId} />
        </div>
      )}

      {built && (
        <>
          <div className={`storage-tray${drag?.moved && spotOf(home, drag.furnitureId) ? ' accepting' : ''}${hovered && 'store' in hovered ? ' hovered' : ''}`} data-store="true">
            <span className="storage-label" data-store="true">
              {drag?.moved && spotOf(home, drag.furnitureId) ? 'Drop here to store it' : stored.length > 0 ? 'Storage: drag a piece into your room' : 'Storage is empty'}
            </span>
            {stored.map((piece) => (
              <button
                key={piece.id}
                type="button"
                className={`storage-piece draggable${drag?.moved && drag.furnitureId === piece.id ? ' lifted' : ''}`}
                data-store="true"
                aria-label={`${piece.name}: drag into your room, or tap to place`}
                onPointerDown={(event) => pressPiece(event, piece.id)}
                onPointerMove={movePiece}
                onPointerUp={(event) => dropPiece(event, () => startPlacing(piece))}
                onPointerCancel={() => setDrag(null)}
                onClick={(event) => event.detail === 0 && startPlacing(piece)}
              >
                <FurnitureSprite furnitureId={piece.id} />
              </button>
            ))}
          </div>

          <div className="room-prompt" aria-live="polite">
            {drag?.moved ? (
              <span>Drop it on a glowing spot{spotOf(home, drag.furnitureId) ? ', or on Storage to put it away' : ''}.</span>
            ) : placing ? (
              <>
                <span>
                  Tap a glowing spot {placing.place === 'wall' ? 'on the wall' : 'on the floor'} for the {placing.name}.
                </span>
                {spotOf(home, placing.id) && (
                  <button
                    type="button"
                    className="button-secondary small"
                    onClick={() => {
                      onStore(placing.id)
                      setPlacing(null)
                    }}
                  >
                    Store
                  </button>
                )}
                <button type="button" className="button-secondary small" onClick={() => setPlacing(null)}>
                  Cancel
                </button>
              </>
            ) : home.owned.length === 0 ? (
              <span>Your home is bare. Buy furniture below with coins from your quests.</span>
            ) : (
              <span>Drag a piece, or tap it then tap where it goes. Drop it on Storage to put it away.</span>
            )}
          </div>

          {groups.map(([where, title]) => {
            const pieces = shown.filter((piece) => piece.place === where)
            return pieces.length === 0 ? null : (
              <section key={where} className="furniture-group">
                <h3>{title}</h3>
                <ul className="furniture-list">
                  {pieces.map((piece) => {
                    const owned = home.owned.includes(piece.id)
                    const standing = spotOf(home, piece.id)
                    const elsewhere = standing && standing.roomId !== room.id ? ROOMS.find(({ id }) => id === standing.roomId)?.name : null
                    return (
                      <li key={piece.id}>
                        <span className="furniture-icon">
                          <FurnitureSprite furnitureId={piece.id} />
                        </span>
                        <span className="furniture-text">
                          <strong>{piece.name}</strong>
                          <span>{piece.description}</span>
                        </span>
                        {!owned ? (
                          <button type="button" className="button-secondary small" disabled={hero.game.coins < piece.price} data-sfx onClick={() => onBuy(piece.id)}>
                            <span className="coin-icon" aria-hidden="true" /> {piece.price}
                          </button>
                        ) : standing && !elsewhere ? (
                          <span className="furniture-status">In this room</span>
                        ) : (
                          <button type="button" className="button-secondary small" onClick={() => startPlacing(piece)}>
                            {elsewhere ? `Bring from ${elsewhere}` : 'Place'}
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
        </>
      )}
    </div>
  )
}

export default HeroRoom
