import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Hero } from './hero'
import MarketScene from './MarketScene'
import { paintWickPortrait } from './marketPixels'
import PixelArt from './PixelArt'
import { cachedImage } from './pixelImage'
import {
  FIGURE_HEADROOM,
  FIGURE_HEIGHT,
  FIGURE_WIDTH,
  handPosition,
  paintFigure,
  type Expression,
  type Face,
  type Pose,
  type StageFacing,
} from './heroPixels'
import Folk, { type PeasantOutfit } from './SceneFolk'
import { MANNERISMS, SPEAKER_NAMES, characterLook, type CastState } from './cast'
import { FIDGET_CHANCE, FIDGETS, IDLE_STANCES, isStanding, nextStance, type IdleStance } from './idleStances'
import { hasStoryFigure, paintStoryFigure, storyFigureAnchors, type PoseBlend } from './storyFigures'
import { SCENE_LIGHTS, cameraZoom, litFigure, sceneDetail, scenePixelsAcross, type SceneLight } from './sceneLight'
import { playSound } from './sounds'
import type { Actor, Flourish, SceneId, Shot, Speaker, Staging } from './story'
import {
  CAMPFIRE,
  DUNGEON_LAMPS,
  ELF_LANTERNS,
  ELF_MUSHROOMS,
  CAMP_LANTERNS,
  CAMP_LIGHTS,
  auroraMiddle,
  CELLAR_TORCHES,
  DESERT_SAND,
  DUNGEON_DRIPS,
  FEN_EMBERS,
  FORT_SMOKE,
  KEEP_SNOW,
  GATE_EMBERS,
  LAVA_GLOWS,
  TOWN_LIGHTS,
  WAR_TORCHES,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  STEPPE_WIND,
  paintCampNight,
  paintCampRaid,
  paintHarvestFair,
  paintLanternCitadel,
  paintLanternHall,
  CITADEL_LANTERN,
  BRIDGE_LANTERNS,
  HALL_LANTERNS,
  FAIR_BONFIRE,
  FAIR_LANTERNS,
  paintBoneDesert,
  paintBurnedGate,
  paintBurnedVillage,
  paintCinderFen,
  paintDungeon,
  paintElvenForest,
  paintHarrowFord,
  paintKeepCourtyard,
  paintMothHill,
  paintVolcanoFortress,
  paintWarCircle,
  paintSaltRoad,
  paintFortCellar,
  paintFortYard,
  paintKeepHall,
  paintSteppeCamp,
  type Point,
} from './storyScenes'

const WICK_PORTRAIT = paintWickPortrait()

/** Where each member of the cast stands across the stage, as a percentage of its width. */
const STAGE_MARKS: Record<number, readonly number[]> = { 1: [50], 2: [28, 72], 3: [17, 50, 83], 4: [13, 38, 63, 87] }

/** Specks of dust drifting through the cellar's torchlight. */
const DUST: readonly [number, number, number][] = [
  [58, 40, 0],
  [84, 70, 1.5],
  [118, 34, 3],
  [142, 76, 4.5],
]

/** A round puff of smoke in half-size pixels: rows of an oval, paler toward its lit top. */
const SMOKE_PUFF: readonly { x: number; y: number; width: number; fill: string }[] = Array.from({ length: 12 }, (_, row) => {
  const y = -3 + row * 0.5
  const half = Math.round(Math.sqrt(Math.max(0, 1 - ((y + 0.25) / 3) ** 2)) * 3.5 * 2) / 2
  return { x: -half, y, width: half * 2, fill: row < 4 ? '#b0a8b4' : row < 8 ? '#8a8290' : '#6e6878' }
})

function Smoke() {
  return (
    <>
      {FORT_SMOKE.flatMap(([x, y], plume) =>
        [0, 1, 2].map((puff) => (
          <g key={`${plume}-${puff}`} className="smoke-puff" style={{ animationDelay: `${-(puff * 2 + plume * 0.7)}s` }}>
            {SMOKE_PUFF.map((row) => (
              <rect key={row.y} x={x + row.x} y={y + row.y} width={row.width} height={0.5} fill={row.fill} opacity={0.42} />
            ))}
          </g>
        )),
      )}
    </>
  )
}

function Torches({ fine = false }: { fine?: boolean }) {
  const speck = fine ? 0.5 : 1
  return (
    <>
      {CELLAR_TORCHES.map(([x, y], index) =>
        fine ? (
          <Flames key={x} x={x} y={y + 1} height={6} halfWidth={2} fine />
        ) : (
          <g key={x} className={index ? 'flicker' : 'flicker-slow'}>
            <rect x={x - 14} y={y - 12} width={28} height={26} fill="#ffb456" opacity={0.08} />
            <rect x={x - 8} y={y - 7} width={16} height={16} fill="#ffb456" opacity={0.1} />
            <rect x={x - 2} y={y - 4} width={4} height={5} fill="#e2803a" />
            <rect x={x - 1} y={y - 6} width={2} height={5} fill="#ffd27a" />
          </g>
        ),
      )}
      {DUST.map(([x, y, delay]) => (
        <rect key={x} className="dust-mote" x={x} y={y} width={speck} height={speck} fill="#c8b8a0" style={{ animationDelay: `${-delay}s` }} />
      ))}
    </>
  )
}

interface MannerismProps {
  actor: Actor
  pose: Pose
  /** Flipped with the figure when it turns the other way from how it's drawn. */
  mirrored: boolean
  /**
   * Where the pipe's bowl and the near hand are on a figure in the three-quarter style, which draws its own moth jar;
   * left out for the older figures.
   */
  anchors?: { pipe: Point; hand: Point }
}

/** Holt's pipe smoke and Brannoc's coin, drawn over their figures in the same pixel grid. */
function Mannerism({ actor, pose, mirrored, anchors }: MannerismProps) {
  const flip = mirrored ? ' mirrored' : ''
  const habit = MANNERISMS[actor]
  if (habit === 'pipe-smoke') {
    const [pipeX, pipeY] = anchors?.pipe ?? [22, 17 + FIGURE_HEADROOM]
    return (
      <svg className={`mannerism${flip}`} viewBox={`0 0 ${FIGURE_WIDTH} ${FIGURE_HEIGHT}`} aria-hidden="true">
        {[0, 1.3, 2.6].map((delay) => (
          <rect key={delay} className="pipe-puff" x={pipeX} y={pipeY - 1} width={1.5} height={1.5} fill="#c8c0c8" style={{ animationDelay: `${-delay}s` }} />
        ))}
      </svg>
    )
  }
  if (anchors) {
    if (habit === 'coin-flip' && (pose === 'stand' || pose === 'stand-easy' || pose === 'bound')) {
      const [x, y] = anchors.hand
      return (
        <svg className={`mannerism${flip}`} viewBox={`0 0 ${FIGURE_WIDTH} ${FIGURE_HEIGHT}`} aria-hidden="true">
          <g className="coin-toss">
            <rect x={x - 0.5} y={y - 3} width={1.5} height={1.5} fill="#e8b33a" />
            <rect x={x - 0.5} y={y - 3} width={0.5} height={0.5} fill="#ffe08a" />
          </g>
        </svg>
      )
    }
    return null
  }
  // The coin needs a free right hand: hanging down, or resting easy across the body.
  if (habit === 'coin-flip' && (pose === 'bound' || pose === 'stand' || pose === 'stand-easy')) {
    const [x, y] = pose === 'bound' ? [15, 28 + FIGURE_HEADROOM] : handPosition(pose, 'right')
    return (
      <svg className={`mannerism${flip}`} viewBox={`0 0 ${FIGURE_WIDTH} ${FIGURE_HEIGHT}`} aria-hidden="true">
        <g className="coin-toss">
          <rect x={x} y={y - 3} width={2} height={2} fill="#e8b33a" />
          <rect x={x} y={y - 3} width={1} height={1} fill="#ffe08a" />
        </g>
      </svg>
    )
  }
  if (habit === 'moth-jar' && (isStanding(pose) || pose === 'talk' || pose === 'point')) {
    // A glass jar in the hanging hand, two moths fluttering inside.
    const [x, y] = handPosition(pose, 'left')
    return (
      <svg className={`mannerism${flip}`} viewBox={`0 0 ${FIGURE_WIDTH} ${FIGURE_HEIGHT}`} aria-hidden="true">
        <rect x={x - 3} y={y + 1} width={6} height={7} fill="#a8c8e0" opacity={0.45} />
        <rect x={x - 3} y={y} width={6} height={1} fill="#5a4a3a" />
        <rect className="jar-moth" x={x - 1} y={y + 3} width={2} height={1} fill="#e8dcc0" />
        <rect className="jar-moth" x={x + 1} y={y + 5} width={1} height={1} fill="#e8dcc0" style={{ animationDelay: '-0.6s' }} />
      </svg>
    )
  }
  return null
}

/** Snow drifting down through the Grey Keep's broken window. */
function Snow({ fine = false }: { fine?: boolean }) {
  const flake = fine ? 0.5 : 1
  // Finely drawn snow falls as more, smaller flakes.
  const flakes = fine ? [...KEEP_SNOW, ...KEEP_SNOW.map(([x, y]): Point => [x + 5, y + 9])] : KEEP_SNOW
  return (
    <>
      {flakes.map(([x, y], index) => (
        <rect key={`${x}-${y}`} className="snowflake" x={x} y={y} width={flake} height={flake} fill="#e8ecf4" style={{ animationDelay: `${-index * 0.7}s` }} />
      ))}
    </>
  )
}

/** Embers drifting up off the burned fen. */
function Embers({ fine = false }: { fine?: boolean }) {
  // Finely drawn embers are smaller and twice as many, some hotter than others.
  const embers = fine ? [...FEN_EMBERS, ...FEN_EMBERS.map(([x, y]): Point => [x + 7, y + 5])] : FEN_EMBERS
  return (
    <>
      {embers.map(([x, y], index) => (
        <rect key={`${x}-${y}`} className="ember-rise" x={x} y={y} width={fine ? 0.5 : 1} height={fine ? 0.5 : 1} fill={fine && index % 3 === 0 ? '#ffd27a' : '#e2803a'} style={{ animationDelay: `${-index * 0.6}s` }} />
      ))}
    </>
  )
}

/** Seeds blowing across the steppe on the wind. */
function Wind({ fine = false }: { fine?: boolean }) {
  return (
    <>
      {STEPPE_WIND.map(([x, y], index) => (
        <rect key={x} className="wind-seed" x={x} y={y} width={fine ? 1 : 2} height={fine ? 0.5 : 1} fill="#f0d8a8" style={{ animationDelay: `${-index * 0.7}s` }} />
      ))}
    </>
  )
}

/**
 * One frame of a flame: rows of fire narrowing from a wide base to a point, red-orange at the edges, orange inside,
 * and a pale yellow core, with a tongue licking up to one side. Each frame leans and licks a little differently.
 */
/** How many shapes a fire cycles through; more shapes, each shown more briefly, make it dance more smoothly. */
const FLAME_FRAMES = 6

function flameRows(height: number, halfWidth: number, frame: number, ragged = false): { x: number; y: number; width: number; fill: string }[] {
  const rows = []
  // Each frame is a step round one cycle of the fire's sway.
  const phase = (frame / FLAME_FRAMES) * Math.PI * 2
  const sway = Math.sin(phase)
  for (let row = 0; row < height; row++) {
    const rise = row / height
    // A ragged fire's edge flickers in and out row by row.
    const flicker = ragged ? Math.sin(row * 0.9 + phase * 2) * 1.6 + Math.sin(row * 0.37 - phase) : 0
    const half = Math.max(0.5, halfWidth * (1 - rise) ** 0.8 + flicker)
    const lean = Math.round(sway * rise * 2)
    const left = Math.round(-half + lean)
    const width = Math.max(1, Math.round(half * 2))
    rows.push({ x: left, y: -row, width, fill: '#e2602a' })
    if (rise < 0.75 && width > 2) {
      rows.push({ x: left + 1, y: -row, width: width - 2, fill: '#ffa33a' })
    }
    if (rise < 0.5 && width > 4) {
      rows.push({ x: left + 2, y: -row, width: width - 4, fill: '#ffe08a' })
    }
  }
  // A tongue of flame breaking off the top, drifting from side to side and rising as it goes.
  const tongue = halfWidth * 0.55 * Math.sin(phase * 2 + 0.6)
  const lift = Math.round((frame % 3) * (height / 16 + 0.5))
  if (ragged) {
    // Finely drawn fire licks upward in separate tongues rather than one smooth cone.
    for (const [index, offset] of [-0.55, 0, 0.5].entries()) {
      const tall = height * (0.35 + 0.06 * Math.sin(phase + index * 2.1))
      for (let row = 0; row < tall; row++) {
        const half = Math.max(0.5, 2.2 * (1 - row / tall))
        const x = Math.round(halfWidth * offset * (1 - row / tall / 2) - half + Math.sin(row / 3 + phase + index) * 1.5)
        rows.push({ x, y: -Math.round(height * 0.55) - row, width: Math.max(1, Math.round(half * 2)), fill: row < tall * 0.4 ? '#ffa33a' : '#e2602a' })
      }
    }
  }
  rows.push({ x: Math.round(tongue), y: -height - 1 - lift, width: 1, fill: '#ffa33a' })
  rows.push({ x: Math.round(tongue), y: -height - 2 - lift, width: 1, fill: '#e2602a' })
  return rows
}

/** A fire that dances by swapping between six shapes, never fading, with a soft glow pulsing round it. */
function Flames({ x, y, height, halfWidth, fine = false }: { x: number; y: number; height: number; halfWidth: number; fine?: boolean }) {
  // In a scene painted at double resolution the flames are shaped twice as finely, in half-size pixels.
  const scale = fine ? 2 : 1
  return (
    <>
      <g className="glow-pulse">
        <rect x={x - halfWidth * 4} y={y - height - 2} width={halfWidth * 8} height={height + 6} fill="#ffb456" opacity={0.07} />
        <rect x={x - halfWidth * 2} y={y - height + 2} width={halfWidth * 4} height={height} fill="#ffb456" opacity={0.1} />
      </g>
      {Array.from({ length: FLAME_FRAMES }, (_, frame) => (
        <g key={frame} className={`flame-frame${frame ? ' later' : ''}`} style={{ animationDelay: `${(-frame * 0.6) / FLAME_FRAMES}s` }}>
          {/* Tongues of flame can overlap the body of the fire, so a row's place in the list is part of its key. */}
          {flameRows(height * scale, halfWidth * scale, frame, fine).map((row, index) => (
            <rect key={`${index}:${row.x},${row.y}`} x={x + row.x / scale} y={y + row.y / scale} width={row.width / scale} height={1 / scale} fill={row.fill} />
          ))}
        </g>
      ))}
    </>
  )
}

/** The campfire: dancing flames, a warm glow, and sparks rising into the dark. */
function Campfire() {
  const [x, y] = CAMPFIRE
  return (
    <>
      <Flames x={x} y={y + 1} height={11} halfWidth={5} />
      {[0, 1, 2, 3].map((spark) => (
        <rect key={spark} className="ember-rise" x={x - 3 + spark * 2} y={y - 12} width={1} height={1} fill="#ffd27a" style={{ animationDelay: `${-spark * 0.8}s` }} />
      ))}
    </>
  )
}

/**
 * Quiet background life, small and slow so the eye finds it only after a while: birds, glows, drips, fireflies.
 * Each scene gets one vivid colour against its dull ones.
 */

/** Birds gliding across the sky, flapping now and then: [x, y, seconds to cross]. */
/** A bird's outstretched wings in half-size pixels: a shallow V with the body at its point. */
const FINE_BIRD: readonly Point[] = [[-2.5, -1], [-2, -1], [-1.5, -0.5], [-1, 0], [-0.5, 0], [0, 0.5], [0.5, 0], [1, 0], [1.5, -0.5], [2, -1], [2.5, -1]]

function Birds({ flock, color, fine = false }: { flock: readonly (readonly [number, number, number])[]; color: string; fine?: boolean }) {
  return (
    <>
      {flock.map(([x, y, seconds], index) => (
        <g key={index} className="bird-glide" style={{ animationDuration: `${seconds}s`, animationDelay: `${-index * seconds * 0.4}s` }}>
          <g className="bird-flap" style={{ animationDelay: `${-index * 0.3}s` }}>
            {fine ? (
              FINE_BIRD.map(([dx, dy]) => <rect key={dx} x={x + dx} y={y + dy} width={0.5} height={0.5} fill={color} />)
            ) : (
              <>
                <rect x={x - 2} y={y - 1} width={1} height={1} fill={color} />
                <rect x={x - 1} y={y} width={3} height={1} fill={color} />
                <rect x={x + 2} y={y - 1} width={1} height={1} fill={color} />
              </>
            )}
          </g>
        </g>
      ))}
    </>
  )
}

/** Soft lights that slowly brighten and fade: fire under smoke, a lit window, the sun. */
/**
 * A soft round glow in half-size pixels: three nested ovals, each row stepped to the pixel grid, fainter toward the
 * outside, so the light fades off instead of ending in a hard square.
 */
function glowRows(size: number): { x: number; y: number; width: number; opacity: number }[] {
  const rows = []
  for (const [reach, opacity] of [[1, 0.1], [0.66, 0.14], [0.36, 0.3]] as const) {
    const [rx, ry] = [size * 2 * reach, size * reach]
    for (let dy = -ry; dy <= ry; dy += 0.5) {
      const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2)) * 2) / 2
      if (half > 0) {
        rows.push({ x: -half, y: Math.round(dy * 2) / 2, width: half * 2, opacity })
      }
    }
  }
  return rows
}

function Glows({ spots, color, size = 3, fine = false }: { spots: readonly Point[]; color: string; size?: number; fine?: boolean }) {
  const rows = useMemo(() => (fine ? glowRows(size) : []), [fine, size])
  return (
    <>
      {spots.map(([x, y], index) => (
        <g key={`${x}-${y}`} className="glow-pulse" style={{ animationDelay: `${-index * 1.3}s` }}>
          {fine ? (
            rows.map((row, rowIndex) => <rect key={rowIndex} x={x + row.x} y={y + row.y} width={row.width} height={0.5} fill={color} opacity={row.opacity} />)
          ) : (
            <>
              <rect x={x - size * 2} y={y - size} width={size * 4} height={size * 2} fill={color} opacity={0.18} />
              <rect x={x - size} y={y - size / 2} width={size * 2} height={size} fill={color} opacity={0.5} />
            </>
          )}
        </g>
      ))}
    </>
  )
}

/** Little lights wandering in the dark: fireflies, will-o'-wisps. */
function Wanderers({ spots, color, className, fine = false }: { spots: readonly Point[]; color: string; className: string; fine?: boolean }) {
  return (
    <>
      {spots.map(([x, y], index) => (
        <g key={`${x}-${y}`} className={className} style={{ animationDelay: `${-index * 1.7}s` }}>
          {fine ? (
            <>
              <rect x={x - 1} y={y - 0.5} width={2.5} height={1.5} fill={color} opacity={0.18} />
              <rect x={x - 0.5} y={y - 1} width={1.5} height={2.5} fill={color} opacity={0.18} />
              <rect x={x} y={y} width={0.5} height={0.5} fill={color} />
            </>
          ) : (
            <>
              <rect x={x - 1} y={y - 1} width={3} height={3} fill={color} opacity={0.25} />
              <rect x={x} y={y} width={1} height={1} fill={color} />
            </>
          )}
        </g>
      ))}
    </>
  )
}

/** Stars that twinkle at their own pace. */
function Twinkles({ stars, fine = false }: { stars: readonly Point[]; fine?: boolean }) {
  const size = fine ? 0.5 : 1
  return (
    <>
      {stars.map(([x, y], index) => (
        <g key={`${x}-${y}`} className="star-twinkle" style={{ animationDelay: `${-index * 0.9}s`, animationDuration: `${3 + (index % 3)}s` }}>
          <rect x={x} y={y} width={size} height={size} fill="#fff4c8" />
          {/* A finely drawn star twinkles with a little cross of light round it. */}
          {fine && (
            <>
              <rect x={x - 0.5} y={y} width={1.5} height={0.5} fill="#a8b0e0" opacity={0.7} />
              <rect x={x} y={y - 0.5} width={0.5} height={1.5} fill="#a8b0e0" opacity={0.7} />
            </>
          )}
        </g>
      ))}
    </>
  )
}

/** A drop of water gathering under the arch, falling, and splashing on the flagstones. */
function Drips({ spots, fine = false }: { spots: readonly Point[]; fine?: boolean }) {
  return (
    <>
      {spots.map(([x, y], index) => (
        <g key={x} style={{ animationDelay: `${-index * 2.3}s` }} className="drip">
          {fine ? (
            <>
              <rect x={x} y={y} width={0.5} height={1} fill="#7ad0f0" />
              <rect x={x - 0.25} y={y + 1} width={1} height={0.5} fill="#7ad0f0" />
              <rect x={x} y={y} width={0.5} height={0.5} fill="#d8f4ff" />
            </>
          ) : (
            <rect x={x} y={y} width={1} height={2} fill="#7ad0f0" />
          )}
        </g>
      ))}
    </>
  )
}

/** Rain falling in thin slanted streaks. */
function Rain({ fine = false }: { fine?: boolean }) {
  // Finely drawn rain falls as thinner streaks, and more of them.
  const drops = fine ? [...RAIN, ...RAIN.map(([x, y]): Point => [x + 17, y + 23])] : RAIN
  return (
    <>
      {drops.map(([x, y], index) => (
        <rect key={`${x}-${y}`} className="rain-fall" x={x} y={y} width={fine ? 0.5 : 1} height={fine ? 2.5 : 3} fill="#b8c4d4" opacity={0.6} style={{ animationDelay: `${-index * 0.09}s` }} />
      ))}
    </>
  )
}

/** Where raindrops start, spread over the stage. */
const RAIN: readonly Point[] = Array.from({ length: 36 }, (_, index) => [40 + ((index * 37) % 124), 20 + ((index * 53) % 70)] as const)

/** Rising smoke from one spot: a few soft puffs that drift up and fade, one after another. */
function SmokeColumn({ x, y, color = '#6a6478', fine = false }: { x: number; y: number; color?: string; fine?: boolean }) {
  return (
    <>
      {[0, 1, 2].map((puff) => (
        <g key={puff} className="smoke-puff" style={{ animationDelay: `${-puff * 2}s` }}>
          {fine ? (
            SMOKE_PUFF.map((row) => <rect key={row.y} x={x + row.x * 0.7} y={y + row.y * 0.7} width={row.width * 0.7} height={0.5} fill={color} opacity={0.4} />)
          ) : (
            <>
              <rect x={x - 2} y={y - 2} width={5} height={3} fill={color} opacity={0.4} />
              <rect x={x - 1} y={y - 4} width={3} height={6} fill={color} opacity={0.35} />
            </>
          )}
        </g>
      ))}
    </>
  )
}

/** Something drifting steadily back and forth on a loop, like the moths over Moth Hill. */
function Patrol({ x, y, distance, seconds, children }: { x: number; y: number; distance: number; seconds: number; children: ReactNode }) {
  return (
    <g className="patrol" style={{ animationDuration: `${seconds}s`, ['--patrol-distance' as string]: `${distance}px` }}>
      <g transform={`translate(${x} ${y})`}>{children}</g>
    </g>
  )
}

function FortYardLife() {
  return (
    <>
      <Birds flock={[[-10, 22, 34], [-24, 30, 40], [-16, 16, 46]]} color="#1a1220" fine />
      <Glows fine spots={FORT_SMOKE.map(([x, y]) => [x, y + 6] as Point)} color="#ff6a2a" size={2} />
      <Smoke />
      {/* The sentry walks the yard between the crate and the broken cart, past the cart and the gate. */}
      <Folk kind="sentry" x={120} y={126} range={[94, 144]} seed={11} fine scale={1.6} />
      <rect className="banner-wave" x={90} y={28} width={2} height={6} fill="#a8302a" />
      <rect className="banner-wave late" x={88} y={30} width={4} height={3} fill="#4a2a44" />
      <Glows fine spots={[[60, 53], [110, 53], [150, 53]]} color="#ffb456" size={2} />
    </>
  )
}

function CellarLife() {
  return (
    <>
      <Torches fine />
      <Drips spots={[[46, 60], [154, 64]]} fine />
      <Glows fine spots={[[100, 33], [40, 33]]} color="#ffc56b" size={2} />
      <Wanderers spots={[[96, 60], [106, 80], [64, 70], [136, 66]]} color="#d8c8a0" className="wisp-drift" fine />
      {/* A rat scurrying along the foot of the wall. */}
      <Folk kind="rat" x={52} y={128} range={[52, 132]} color="#2a2226" seed={12} fine />
    </>
  )
}

function KeepLife() {
  return (
    <>
      {/* Pale shafts of window light falling across the hall, dust turning in them. */}
      {[34, 166].map((x, index) => (
        <polygon key={x} className="glow-pulse" points={`${x - 6},62 ${x + 6},62 ${x + 22},110 ${x + 8},110`} fill="#c8d0e8" opacity={0.08} style={{ animationDelay: `${-index * 2}s` }} />
      ))}
      <Wanderers spots={[[44, 80], [52, 96], [176, 84], [184, 100]]} color="#e8ecf4" className="wisp-drift" fine />
      <Glows fine spots={[[50, 105], [150, 105]]} color="#ffc85a" size={2} />
      <Snow fine />
      {/* The candles on the long table, burning low. */}
      {[50, 150].map((x, index) => (
        <g key={x} className={index ? 'flicker' : 'flicker-slow'}>
          <rect x={x - 0.5} y={105} width={1} height={1.5} fill="#ffa33a" />
          <rect x={x - 0.5} y={105.5} width={0.5} height={1} fill="#ffe08a" />
          <rect x={x} y={104.5} width={0.5} height={0.5} fill="#fff4c8" />
        </g>
      ))}
    </>
  )
}

function FenLife() {
  return (
    <>
      <SmokeColumn x={146} y={42} fine />
      <Glows fine spots={[[125, 75]]} color="#ffb456" size={4} />
      <Glows fine spots={[[60, 116], [104, 112], [84, 126], [150, 122]]} color="#3a8a7a" size={1} />
      {/* Moths drawn to the lit window. */}
      <Wanderers spots={[[122, 70], [129, 76], [126, 68]]} color="#f4ead0" className="firefly" fine />
      <Wanderers spots={[[36, 104], [84, 118], [176, 110]]} color="#5ae8d4" className="wisp-drift" fine />
      <Embers fine />
    </>
  )
}

function SteppeLife() {
  return (
    <>
      <Glows fine spots={[[150, 80]]} color="#ffe08a" size={8} />
      <Birds flock={[[-10, 40, 38], [-20, 32, 44]]} color="#3a1420" fine />
      {/* Smoke from the smoke holes of the two tents in the middle of the camp. */}
      <SmokeColumn x={118} y={85} color="#8a6a5a" fine />
      <SmokeColumn x={76} y={82} color="#8a6a5a" fine />
      <Glows fine spots={[[138, 125]]} color="#ffb456" size={2} />
      <Flames x={138} y={127} height={4} halfWidth={2.5} fine />
      {/* Steam rising off the cauldron. */}
      <SmokeColumn x={153} y={110} color="#d8d0c8" fine />
      <Folk kind="horse" x={66} y={83} range={[62, 80]} color="#2a1418" seed={13} fine />
      {/* Gorrak's people about the camp: a man walking between the tents, someone idling by the gold, a woman at the cauldron. */}
      <Folk kind="villager" x={120} y={111} range={[106, 136]} seed={31} outfit={STEPPE_OUTFITS[0]} fine />
      <Folk kind="villager" x={88} y={123} range={[86, 92]} seed={32} outfit={STEPPE_OUTFITS[2]} fine scale={1.1} />
      <Folk kind="raker" x={145} y={126} range={[143, 147]} seed={33} outfit={STEPPE_OUTFITS[1]} fine scale={1.15} workFacing={1} />
      {[[90, 84], [106, 85], [130, 89]].map(([x, y], index) => (
        <rect key={x} className={`banner-wave${index % 2 ? ' late' : ''}`} x={x} y={y} width={1} height={1.5} fill={['#e8c040', '#2a6aaa', '#c8302a'][index]} />
      ))}
      <Wind fine />
    </>
  )
}

function SaltRoadLife() {
  return (
    <>
      {/* Light in the fort's gate and windows, out on the lake. */}
      <Glows fine spots={[[100, 79], [87, 60], [125, 60]]} color="#ffb860" size={3} />
      {/* Glints flashing on the sun's road across the water. */}
      <Twinkles fine stars={[[131, 84], [127, 91], [135, 97], [129, 104], [133, 110]]} />
      <Birds flock={[[-10, 24, 36], [-24, 34, 46], [-18, 30, 40]]} color="#4a2a4a" fine />
      {/* A salt-raker working the pans beside the causeway. */}
      <Folk kind="raker" x={70} y={122} range={[60, 84]} seed={14} outfit={SALT_RAKER} fine scale={1.1} />
      {[[111, 38], [114, 43]].map(([x, y], index) => (
        <rect key={x} className={`banner-wave${index ? ' late' : ''}`} x={x} y={y} width={1.5} height={2} fill="#f0c860" />
      ))}
    </>
  )
}

function BurnedGateLife() {
  return (
    <>
      {/* Embers glowing in the charred door and the beams, and smoke drifting off the towers. */}
      <Glows fine spots={GATE_EMBERS} color="#ff7a2a" size={3} />
      <Glows fine spots={[[100, 86]]} color="#ffd890" size={10} />
      <Smoke />
      <Birds flock={[[-10, 30, 42], [-30, 44, 50]]} color="#1a1020" fine />
      <Wanderers spots={[[60, 70], [100, 50], [140, 64], [80, 96], [120, 84]]} color="#8a8290" className="wisp-drift" fine />
      <rect className="banner-wave" x={63} y={58} width={1} height={7} fill="#8a1a1e" />
      {/* A stray dog trotting along the road. */}
      <Folk kind="dog" x={84} y={118} range={[66, 128]} color="#3a2e26" seed={15} fine />
    </>
  )
}

function HarrowFordLife() {
  return (
    <>
      <Rain fine />
      {/* Foam flashing on the churning river. */}
      <Twinkles fine stars={[[84, 104], [100, 110], [116, 102], [92, 116], [108, 112], [130, 106]]} />
      <rect className="banner-wave" x={61} y={87} width={1.5} height={8} fill="#8a3a30" />
      <rect className="banner-wave late" x={131} y={87} width={1.5} height={8} fill="#3a4a6a" />
      <rect className="banner-wave" x={122} y={60} width={1.5} height={9} fill="#b8a060" />
      <Birds flock={[[-10, 26, 34], [-22, 36, 42], [-36, 20, 38]]} color="#22242a" fine />
    </>
  )
}

function KeepCourtyardLife() {
  return (
    <>
      <Glows fine spots={[[99, 41]]} color="#ffd27a" size={5} />
      <Glows fine spots={[[66, 118], [134, 118]]} color="#ff9a3a" size={3} />
      <Glows fine spots={[[72, 93], [128, 93], [56, 77]]} color="#ffcf6a" size={2} />
      {/* The braziers either side of the path. */}
      {[66, 134].map((x) => (
        <Flames key={x} x={x} y={119.5} height={5} halfWidth={3} fine />
      ))}
      {/* The sentry keeps the open doors, pacing back and forth in front of them. */}
      <Folk kind="sentry" x={100} y={108} range={[86, 114]} seed={16} fine scale={1.25} />
      <Snow fine />
      <Birds flock={[[-10, 40, 40], [-30, 46, 48]]} color="#14161e" fine />
    </>
  )
}

function BurnedVillageLife() {
  return (
    <>
      {/* Embers still glowing in the rubble, the lantern on its post, and the candles at the shrine. */}
      <Glows fine spots={[[62, 104], [148, 106]]} color="#ff8a3a" size={5} />
      {/* Smoke still rising from the heaps where the houses were. */}
      <SmokeColumn x={58} y={98} color="#5a5054" fine />
      <SmokeColumn x={150} y={100} color="#5a5054" fine />
      <Glows fine spots={[[112, 86], [93, 123], [97, 123], [105, 123], [109, 123]]} color="#ffcf6a" size={1} />
      {[93, 97, 105, 109].map((x) => (
        <Flames key={x} x={x + 0.25} y={123.5} height={1.5} halfWidth={0.6} fine />
      ))}
      <Wanderers spots={[[60, 60], [96, 50], [130, 70], [80, 90], [150, 84]]} color="#9a928e" className="wisp-drift" fine />
      <Birds flock={[[-10, 44, 42], [-26, 50, 50]]} color="#1a1418" fine />
      {/* A cat padding through the ruins, round by the doll, clear of the shrine. */}
      <Folk kind="cat" x={128} y={124} range={[118, 140]} color="#2a2224" seed={17} fine />
      <Embers fine />
    </>
  )
}

function MothHillLife() {
  return (
    <>
      <Twinkles fine stars={[[14, 10], [58, 28], [104, 12], [132, 40], [186, 24], [78, 52]]} />
      <Glows fine spots={TOWN_LIGHTS} color="#ffd27a" size={3} />
      <Wanderers spots={[[44, 104], [80, 118], [116, 96], [140, 112], [160, 92]]} color="#e8e4f4" className="firefly" fine />
      <Glows fine spots={[[57, 97], [59, 101], [56, 105], [60, 109]]} color="#7ad8ff" size={1} />
      {/* A shooting star: a bright head and a tail fading behind it. */}
      <g className="shooting-star">
        <rect x={63} y={36} width={1} height={0.5} fill="#ffffff" />
        <rect x={60} y={36} width={3} height={0.5} fill="#fff4d8" opacity={0.7} />
        <rect x={56} y={36} width={4} height={0.5} fill="#c8c0e8" opacity={0.35} />
      </g>
      {/* Pale moths drifting off toward the town's lights, the way they always do. */}
      {[[60, 70, 22], [80, 58, 26], [50, 90, 30]].map(([x, y, seconds]) => (
        <Patrol key={x} x={x} y={y} distance={80} seconds={seconds}>
          <rect x={-1} y={-1} width={2.5} height={2} fill="#f4ead0" opacity={0.1} />
          <rect x={0} y={0} width={0.5} height={0.5} fill="#8a7e64" />
          <rect x={-0.5} y={-0.5} width={0.5} height={0.5} fill="#f4ead0" />
          <rect x={0.5} y={-0.5} width={0.5} height={0.5} fill="#f4ead0" />
          <rect x={-0.5} y={0} width={0.5} height={0.5} fill="#c8bea4" />
          <rect x={0.5} y={0} width={0.5} height={0.5} fill="#c8bea4" />
        </Patrol>
      ))}
    </>
  )
}

function WarCircleLife() {
  return (
    <>
      <Glows fine spots={WAR_TORCHES} color="#ffb03a" size={7} />
      <Glows fine spots={[[100, 72]]} color="#ffc25a" size={14} />
      <Glows fine spots={[[66, 112], [134, 112]]} color="#ff6a3a" size={3} />
      {WAR_TORCHES.map(([x, y]) => (
        <Flames key={x} x={x} y={y} height={5} halfWidth={2.5} fine />
      ))}
      {[58, 80, 120, 142].map((x, index) => (
        <rect key={x} className={`banner-wave${index % 2 ? ' late' : ''}`} x={x + 6.5} y={74.5} width={1} height={9} fill={['#2a6aaa', '#e8c040', '#3a8a4a', '#c8302a'][index]} />
      ))}
      {/* A rider crossing behind the horde, along the far edge of the ring. */}
      <Folk kind="rider" x={60} y={92} range={[56, 144]} color="#1e1018" seed={18} fine />
      <Wind fine />
    </>
  )
}

function DungeonLife() {
  return (
    <>
      {/* The everlasting lamps: steady little flames that never gutter, each with a warm glow. */}
      <Glows fine spots={DUNGEON_LAMPS.map(([x, y]) => [x, y - 3] as Point)} color="#ffc870" size={4} />
      {DUNGEON_LAMPS.map(([x, y]) => (
        <Flames key={x} x={x} y={y} height={y > 64 ? 3 : 5} halfWidth={y > 64 ? 1.2 : 2} fine />
      ))}
      <Drips spots={DUNGEON_DRIPS} fine />
      <Glows fine spots={[[11, 92], [188, 90], [63, 70], [137, 72]]} color="#6ae07a" size={2} />
      <Glows fine spots={[[56, 138], [148, 146]]} color="#5ad0c0" size={2} />
      <Folk kind="rat" x={60} y={120} range={[48, 140]} color="#3a3640" seed={19} fine />
    </>
  )
}

function ElvenForestLife() {
  return (
    <>
      <Glows fine spots={ELF_LANTERNS.map(([x, y]) => [x, y - 4] as Point)} color="#bff4e4" size={5} />
      <Glows fine spots={ELF_MUSHROOMS} color="#5ae4f0" size={4} />
      {/* The giant flowers and the little homes' windows glowing. */}
      <Glows fine spots={[[52, 131], [150, 134], [125, 143]]} color="#f8c8e8" size={4} />
      <Glows fine spots={[[45, 105], [156, 105], [79, 123]]} color="#ffd890" size={2} />
      {/* Smoke curling from the mushroom cottage's chimney. */}
      <SmokeColumn x={80} y={106} color="#e8e0f0" fine />
      {/* Orbs of light drifting slowly through the glade, in pastel colours. */}
      <Wanderers spots={[[70, 70], [130, 60], [110, 96], [90, 116], [146, 84]]} color="#ffd8f0" className="wisp-drift" fine />
      <Wanderers spots={[[60, 96], [100, 70], [140, 110], [120, 80]]} color="#c8f4ff" className="wisp-drift" fine />
      <Wanderers spots={[[54, 80], [70, 110], [120, 90], [150, 112], [96, 60], [140, 84]]} color="#e8f48a" className="firefly" fine />
      {/* Big pastel butterflies fluttering across the glade, and falling petals. */}
      {BUTTERFLIES.map(([x, y, seconds, color]) => (
        <Patrol key={x} x={x} y={y} distance={70} seconds={seconds}>
          <g className="bird-flap">
            <rect x={-1.5} y={-1.5} width={1.5} height={1.5} fill={color} />
            <rect x={0.5} y={-1.5} width={1.5} height={1.5} fill={color} />
            <rect x={-1} y={0} width={1} height={1} fill={color} opacity={0.8} />
            <rect x={0.5} y={0} width={1} height={1} fill={color} opacity={0.8} />
          </g>
          <rect x={0} y={-1} width={0.5} height={2} fill="#3a2a3a" />
        </Patrol>
      ))}
      {PETALS.map(([x, y], index) => (
        <rect key={x} className="snowflake" x={x} y={y} width={0.5} height={0.5} fill="#ffb4d8" style={{ animationDelay: `${-index * 0.9}s`, animationDuration: '6s' }} />
      ))}
      <Glows fine spots={[[126, 88]]} color="#f4fcf4" size={4} />
      <Twinkles fine stars={[[92, 100], [100, 104], [108, 99], [96, 106]]} />
    </>
  )
}

/** The elven forest's butterflies: where each starts, how many seconds it takes to cross, and its colour. */
const BUTTERFLIES: readonly (readonly [number, number, number, string])[] = [
  [50, 104, 18, '#f8a8d0'],
  [70, 80, 24, '#c8a8f8'],
  [60, 118, 21, '#a8e8f8'],
]

/** Where petals start falling in the elven forest. */
const PETALS: readonly Point[] = [[54, 40], [72, 52], [96, 44], [118, 36], [140, 48], [150, 60], [64, 70], [130, 66]]

function VolcanoFortressLife() {
  return (
    <>
      <Glows fine spots={LAVA_GLOWS} color="#ffb03a" size={9} />
      <Glows fine spots={[[49, 108], [153, 108], [49, 80], [153, 76]]} color="#ff8a2a" size={3} />
      <Twinkles fine stars={[[96, 120], [100, 121], [104, 120]]} />
      <Birds flock={[[-10, 40, 22], [-18, 46, 26], [-30, 36, 24]]} color="#0e080c" fine />
      {/* Smoke and sparks from the mint's furnace chimneys. */}
      <SmokeColumn x={64} y={40} color="#3a2a30" fine />
      <SmokeColumn x={136} y={40} color="#3a2a30" fine />
      {/* The sentry paces the far end of the bridge, before the fortress gate. */}
      <Folk kind="sentry" x={100} y={99} range={[94, 106]} seed={20} fine />
      <Embers fine />
    </>
  )
}

function BoneDesertLife() {
  return (
    <>
      <Glows fine spots={[[148, 78]]} color="#ffb03a" size={5} />
      <Glows fine spots={[[156, 60], [168, 60], [140, 88], [178, 86]]} color="#ffb03a" size={1} />
      <Glows fine spots={[[72, 104]]} color="#ffcf5a" size={2} />
      <Birds flock={[[-10, 40, 40], [-26, 48, 48], [-40, 44, 44]]} color="#241418" fine />
      {/* A scorpion scuttling across the sand. */}
      <Folk kind="scorpion" x={96} y={142} range={[90, 128]} color="#3a2214" seed={21} fine />
      {DESERT_SAND.map(([x, y], index) => (
        <rect key={x} className="wind-seed" x={x} y={y} width={1} height={0.5} fill="#f8e0b0" style={{ animationDelay: `${-index * 0.7}s` }} />
      ))}
    </>
  )
}

/** The camp on the night of the raid: smoke drifting over it, the fire low, dropped torches still burning. */
function CampRaidLife() {
  return (
    <>
      <SmokeColumn x={64} y={60} color="#4a4450" />
      <SmokeColumn x={150} y={70} color="#4a4450" />
      <Glows fine spots={[[103, 115], [111, 121], [149, 117], [65, 129]]} color="#ff9a3a" size={2} />
      <Wanderers spots={[[60, 70], [100, 56], [140, 66], [120, 90]]} color="#8a8290" className="wisp-drift" />
      <Campfire />
    </>
  )
}

/** The Harvest Fair: fireworks overhead, lanterns glowing, couples dancing round the bonfire. */
function HarvestFairLife() {
  const [fireX, fireY] = FAIR_BONFIRE
  return (
    <>
      {FIREWORKS.map(([x, y, color], index) => (
        <g key={x} className="firework" style={{ animationDelay: `${-index * 1.4}s`, transformOrigin: `${x}px ${y}px` }}>
          {FIREWORK_SPARKS.map(([dx, dy], spark) => (
            <rect key={`${dx}-${dy}`} x={x + dx} y={y + dy} width={0.5} height={0.5} fill={spark < 12 ? color : '#fff4d8'} />
          ))}
          <rect x={x} y={y} width={0.5} height={0.5} fill="#fff4d8" />
        </g>
      ))}
      {FAIR_LANTERNS.map(([x, y, color]) => (
        <Glows fine key={`${x}-${y}`} spots={[[x + 1, y + 1]]} color={color} size={1} />
      ))}
      {/* Fair-goers crossing the square, dancing, waving, and clapping along. */}
      <Folk kind="villager" x={46} y={114} range={[40, 160]} seed={23} outfit={FAIR_OUTFITS[0]} fine />
      <Folk kind="villager" x={152} y={114} range={[40, 160]} seed={24} outfit={FAIR_OUTFITS[1]} fine />
      {/* The girl with flowers in her hair walks along the back of the square, on the cobbles just in front of the stalls. */}
      <Folk kind="villager" x={100} y={111.5} range={[44, 156]} seed={25} outfit={FAIR_OUTFITS[2]} fine />
      <Flames x={fireX} y={fireY + 4} height={16} halfWidth={8} fine />
      {/* Logs stacked under the fire, their ends glowing. */}
      {[[-9, 2.5, 18], [-7, 3.5, 15]].map(([dx, dy, length]) => (
        <g key={dx}>
          <rect x={fireX + dx} y={fireY + dy} width={length} height={1} fill="#4a2e1a" />
          <rect x={fireX + dx} y={fireY + dy} width={length} height={0.5} fill="#6a4426" />
          <rect x={fireX + dx} y={fireY + dy} width={0.5} height={1} fill="#ff8a3a" />
          <rect x={fireX + dx + length - 0.5} y={fireY + dy} width={0.5} height={1} fill="#e2602a" />
        </g>
      ))}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((spark) => (
        <rect key={spark} className="ember-rise" x={fireX - 4 + spark * 1.2} y={fireY - 12} width={0.5} height={0.5} fill={spark % 3 ? '#ffd27a' : '#fff4c8'} style={{ animationDelay: `${-spark * 0.45}s` }} />
      ))}
    </>
  )
}

/** Where a firework's sparks fly: an outer ring of twelve in its colour, an inner ring of six in white. */
const FIREWORK_SPARKS: readonly Point[] = [
  ...Array.from({ length: 12 }, (_, index): Point => [Math.round(Math.cos((index / 12) * Math.PI * 2) * 12) / 2, Math.round(Math.sin((index / 12) * Math.PI * 2) * 12) / 2]),
  ...Array.from({ length: 6 }, (_, index): Point => [Math.round(Math.cos((index / 6) * Math.PI * 2 + 0.5) * 6) / 2, Math.round(Math.sin((index / 6) * Math.PI * 2 + 0.5) * 6) / 2]),
]

/** A salt-raker: a broad straw hat against the glare, a pale shirt, rolled breeches. */
const SALT_RAKER: PeasantOutfit = { style: 'tunic', skin: '#b07a52', hair: '#3a2a1e', top: '#e8e0cc', bottom: '#6a5a44', headwear: 'cap', accent: '#d8b868' }

/** What Gorrak's people wear: a rider's red coat and fur cap, a woman's blue dress and gold kerchief, a herder's leathers. */
const STEPPE_OUTFITS: readonly PeasantOutfit[] = [
  { style: 'tunic', skin: '#c89070', hair: '#2a1a14', top: '#a8402e', bottom: '#5a3a24', headwear: 'cap', accent: '#6a4a30' },
  { style: 'dress', skin: '#b07a5a', hair: '#1a1210', top: '#2a5a9a', bottom: '#8a3a24', headwear: 'kerchief', accent: '#e8b33a' },
  { style: 'tunic', skin: '#d0a080', hair: '#3a2418', top: '#6a5a3a', bottom: '#3a2a1e', headwear: 'cap', accent: '#2a5a9a' },
]

/** The fair-goers' festival clothes: a woman in a red skirt and kerchief, a man in a green tunic and cap, a girl crowned with flowers. */
const FAIR_OUTFITS: readonly PeasantOutfit[] = [
  { style: 'dress', skin: '#e8b890', hair: '#5a3a24', top: '#e8d8b8', bottom: '#a83a3a', headwear: 'kerchief', accent: '#3a6aaa' },
  { style: 'tunic', skin: '#c89070', hair: '#3a2a1e', top: '#4a7a3a', bottom: '#6a4a2a', headwear: 'cap', accent: '#a8302a' },
  { style: 'dress', skin: '#f0c8a0', hair: '#a8582a', top: '#f4ecd8', bottom: '#d8a830', headwear: 'flowers', accent: '#ff8aa8' },
]

/** The citadel: moths circling its great lantern, windows glowing, sparks rising off the burning oil. */
function LanternCitadelLife() {
  const [x, y] = CITADEL_LANTERN
  return (
    <>
      <Glows fine spots={[[x, y]]} color="#ffe9a0" size={4} />
      <Wanderers spots={[[x - 10, y - 2], [x + 9, y + 3], [x - 4, y + 9], [x + 12, y - 6], [x - 14, y + 5]]} color="#f4ead0" className="firefly" />
      <Glows fine spots={BRIDGE_LANTERNS} color="#ffcf5a" size={1} />
      <Glows fine spots={[[120, 87]]} color="#ffb04a" size={3} />
      <Wanderers spots={[[40, 122], [80, 128], [150, 124], [120, 130]]} color="#3a3260" className="wisp-drift" />
      {EMBER_RISES.map(([ex, ey], index) => (
        <rect key={ex} className="ember-rise" x={ex} y={ey} width={0.5} height={0.5} fill="#ffd27a" style={{ animationDelay: `${-index * 0.6}s` }} />
      ))}
    </>
  )
}

/** Where sparks lift off the oil pouring down the spire. */
const EMBER_RISES: readonly Point[] = [[110, 112], [130, 116], [119, 128], [111, 140], [131, 136]]

/** The hall: every lantern glowing, and the moths inside them stirring. */
function LanternHallLife() {
  return (
    <>
      {HALL_LANTERNS.map(([x, y], index) => (
        <Glows fine key={x} spots={[[x, y + 1.5]]} color="#ffcf5a" size={index % 2 ? 3 : 2} />
      ))}
      <Wanderers spots={HALL_LANTERNS.map(([x, y]) => [x, y + 1.5] as Point)} color="#5a4a3a" className="jar-moth" fine />
    </>
  )
}

/** Where fireworks burst over the fair, and their colours. */
const FIREWORKS: readonly (readonly [number, number, string])[] = [
  [60, 38, '#ff6a8a'],
  [104, 30, '#ffd84a'],
  [146, 40, '#5ae0d0'],
  [82, 46, '#c88aff'],
]

/** Where the aurora's curtains of light rise. */
const AURORA_CURTAINS = [46, 58, 71, 83, 97, 109, 122, 134, 147, 158]

/** The night camp: an aurora shimmering, lanterns glowing, the banner flapping, a sentry on his rounds. */
function CampNightLife() {
  const [fireX, fireY] = CAMPFIRE
  return (
    <>
      {/* Thin curtains of light rippling up out of the aurora. */}
      {AURORA_CURTAINS.map((x, index) => (
        <rect key={x} className="aurora-shimmer" x={x} y={auroraMiddle(x) - 9} width={1} height={9} fill={index % 2 ? '#7ad8c0' : '#a888e0'} style={{ animationDelay: `${-index * 1.1}s` }} />
      ))}
      <rect className="shooting-star" x={48} y={34} width={6} height={1} fill="#fff4d8" />
      <Twinkles fine stars={[[12, 8], [53, 20], [96, 6], [131, 30], [184, 12], [74, 44], [150, 8], [110, 48]]} />
      {/* A sentry walking his rounds on the ground inside the palisade, with a lantern and a spear. */}
      <Folk kind="sentry" x={70} y={99} range={[64, 94]} seed={22} fine />
      {/* The banner's tail flaps between two shapes. */}
      <rect className="banner-wave" x={116} y={67} width={2} height={6} fill="#8a2a22" />
      <rect className="banner-wave late" x={113} y={69} width={4} height={3} fill="#1c1e36" />
      {CAMP_LANTERNS.map(([x, y, color]) => (
        <Glows fine key={`${x}-${y}`} spots={[[x + 1, y + 1]]} color={color} size={1} />
      ))}
      <Glows fine spots={CAMP_LIGHTS} color="#ffb456" size={2} />
      {[0, 1, 2].map((puff) => (
        <g key={puff} className="smoke-puff" style={{ animationDelay: `${-puff * 2}s` }}>
          <rect x={fireX - 2} y={fireY - 16} width={5} height={3} fill="#6a6478" opacity={0.4} />
          <rect x={fireX - 1} y={fireY - 18} width={3} height={6} fill="#6a6478" opacity={0.35} />
        </g>
      ))}
      <Wanderers spots={[[30, 104], [64, 122], [150, 110], [184, 128], [96, 98]]} color="#d4f05a" className="firefly" />
      <Wanderers spots={[[56, 100], [140, 120], [100, 138], [172, 98]]} color="#5ae0d0" className="firefly" />
      <Campfire />
    </>
  )
}

/** Each painted setting, and the movement drawn over it. */
const SETTINGS = {
  'fort-yard': { paint: paintFortYard, Life: FortYardLife },
  'fort-cellar': { paint: paintFortCellar, Life: CellarLife },
  'keep-hall': { paint: paintKeepHall, Life: KeepLife },
  'cinder-fen': { paint: paintCinderFen, Life: FenLife },
  'steppe-camp': { paint: paintSteppeCamp, Life: SteppeLife },
  'camp-night': { paint: paintCampNight, Life: CampNightLife },
  'camp-raid': { paint: paintCampRaid, Life: CampRaidLife },
  'harvest-fair': { paint: paintHarvestFair, Life: HarvestFairLife },
  'lantern-citadel': { paint: paintLanternCitadel, Life: LanternCitadelLife },
  'lantern-hall': { paint: paintLanternHall, Life: LanternHallLife },
  'salt-road': { paint: paintSaltRoad, Life: SaltRoadLife },
  dungeon: { paint: paintDungeon, Life: DungeonLife },
  'burned-gate': { paint: paintBurnedGate, Life: BurnedGateLife },
  'harrow-ford': { paint: paintHarrowFord, Life: HarrowFordLife },
  'keep-courtyard': { paint: paintKeepCourtyard, Life: KeepCourtyardLife },
  'burned-village': { paint: paintBurnedVillage, Life: BurnedVillageLife },
  'moth-hill': { paint: paintMothHill, Life: MothHillLife },
  'war-circle': { paint: paintWarCircle, Life: WarCircleLife },
  'elven-forest': { paint: paintElvenForest, Life: ElvenForestLife },
  'volcano-fortress': { paint: paintVolcanoFortress, Life: VolcanoFortressLife },
  'bone-desert': { paint: paintBoneDesert, Life: BoneDesertLife },
} as const

function PaintedSetting({ scene }: { scene: Exclude<SceneId, 'market'> }) {
  const { paint, Life } = SETTINGS[scene]
  return (
    <svg viewBox={`0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}`} preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges" aria-hidden="true">
      <image href={cachedImage(`scene-${scene}`, paint)} width={SCENE_WIDTH} height={SCENE_HEIGHT} className="street-layer" />
      <Life />
    </svg>
  )
}

const prefersStillness = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** True for a moment every few seconds, at an uneven pace, so a crowd never blinks in step. */
function useBlinking(): boolean {
  const [blinking, setBlinking] = useState(false)
  useEffect(() => {
    if (prefersStillness()) {
      return
    }
    let timer: number
    const waitForBlink = () => {
      timer = window.setTimeout(
        () => {
          setBlinking(true)
          timer = window.setTimeout(() => {
            setBlinking(false)
            waitForBlink()
          }, 140)
        },
        2200 + Math.random() * 3000,
      )
    }
    waitForBlink()
    return () => window.clearTimeout(timer)
  }, [])
  return blinking
}

/**
 * Breathing in and out, slowly and evenly, each character at their own pace so a group never breathes in step: true
 * while breathing in.
 */
function useBreathing(): boolean {
  const [inhaling, setInhaling] = useState(false)
  useEffect(() => {
    if (prefersStillness()) {
      return
    }
    const half = 1400 + Math.random() * 700
    const timer = window.setInterval(() => setInhaling((current) => !current), half)
    return () => window.clearInterval(timer)
  }, [])
  return inhaling
}

/**
 * Where a listening character looks: ahead most of the time, but every so often a glance back over their shoulder or
 * down at their feet for a second or so. Whoever is talking keeps their eyes ahead.
 */
function useGlance(talking: boolean): Face['gaze'] {
  const [gaze, setGaze] = useState<Face['gaze']>('ahead')
  useEffect(() => {
    if (talking || prefersStillness()) {
      return
    }
    // Start each quiet spell looking ahead, even if talking cut off a glance halfway.
    let timer = window.setTimeout(() => setGaze('ahead'), 0)
    const waitToGlance = () => {
      timer = window.setTimeout(
        () => {
          setGaze(Math.random() < 0.55 ? 'back' : 'down')
          timer = window.setTimeout(() => {
            setGaze('ahead')
            waitToGlance()
          }, 800 + Math.random() * 900)
        },
        4000 + Math.random() * 6000,
      )
    }
    waitToGlance()
    return () => window.clearTimeout(timer)
  }, [talking])
  return talking ? 'ahead' : gaze
}

/** While `talking`, flips between an open and a closed mouth, like a character mouthing their words. */
function useMouthOpen(talking: boolean): boolean {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!talking || prefersStillness()) {
      return
    }
    const timer = window.setInterval(() => setOpen((wasOpen) => !wasOpen), 120)
    return () => {
      window.clearInterval(timer)
      setOpen(false)
    }
  }, [talking])
  return talking && open
}

/**
 * While a character just stands, they shift now and then into another of their stances, at their own uneven pace, so
 * the cast never stands frozen. Any other pose is shown as it is.
 */
/** How long each in-between moment of a shift in stance lasts, and how far along each one is. */
const SHIFT_STEP_MS = 110
const SHIFT_STEPS = [1 / 3, 2 / 3] as const

/** How long a character holds a fidget before easing back into their stance. */
const FIDGET_HOLD_MS = 1100

/**
 * While a character just stands, they shift between their idle stances every few seconds, moving through two
 * in-between moments on the way rather than snapping from one stance to the next. Now and then, instead of shifting,
 * they ease into their own fidget, hold it for a moment, and ease back. Returns the pose to draw, and how far through a
 * move they are, if they're mid-move.
 */
function useIdleStance(actor: Actor, pose: Pose): { pose: Pose; blend?: PoseBlend } {
  const [stance, setStance] = useState<{ pose: Pose; blend?: PoseBlend }>({ pose: IDLE_STANCES[actor][0] })
  // The stance they're settled in, kept outside of state so a new wait can start from it without re-rendering.
  const settled = useRef<IdleStance>(IDLE_STANCES[actor][0])
  const standing = isStanding(pose)
  useEffect(() => {
    if (!standing || prefersStillness()) {
      return
    }
    let timer: number
    /** Eases from one pose to another through the in-between moments, then calls `then`. */
    const move = (from: Pose, to: Pose, then: () => void, step = 0) => {
      if (step < SHIFT_STEPS.length) {
        setStance({ pose: to, blend: { from, amount: SHIFT_STEPS[step] } })
        timer = window.setTimeout(() => move(from, to, then, step + 1), SHIFT_STEP_MS)
        return
      }
      setStance({ pose: to })
      then()
    }
    const waitToShift = () => {
      timer = window.setTimeout(() => {
        const fidget = FIDGETS[actor]
        const current = settled.current
        if (fidget && Math.random() < FIDGET_CHANCE) {
          move(current, fidget, () => {
            timer = window.setTimeout(() => move(fidget, current, waitToShift), FIDGET_HOLD_MS)
          })
          return
        }
        const next = nextStance(actor, current)
        settled.current = next
        move(current, next, waitToShift)
      }, 3500 + Math.random() * 4500)
    }
    waitToShift()
    return () => window.clearTimeout(timer)
  }, [actor, standing])
  return standing ? stance : { pose }
}

interface ActorFigureProps {
  actor: Actor
  pose: Pose
  mood: Expression
  /** Whether this actor's line is still being typed out. */
  talking: boolean
  hero: Hero
  cast: CastState
  /** Drawn smaller as a child or a teenager, in the Prologue. */
  age?: 'child' | 'teen'
  facing: StageFacing
  /** The scene's light, which tints the figure so it belongs in the place it stands. */
  light: SceneLight
  /** Whether to draw the character's habit, like Holt's pipe smoke, which they drop while speaking. */
  showMannerism: boolean
  /** How finely to draw the figure, matching the pixels of the scene it stands in. */
  detail: number
}

function ActorFigure({ actor, pose: staged, mood, talking, hero, cast, age, facing, light, showMannerism, detail }: ActorFigureProps) {
  // As a child or a teenager, the hero has no sword to rest a hand on, so they just stand.
  const { pose, blend } = useIdleStance(actor, age && staged === 'hand-on-hilt' ? 'stand' : staged)
  const state = actor === 'hero' ? null : cast[actor]
  const blinking = useBlinking()
  const inhaling = useBreathing()
  const gaze = useGlance(talking)
  const mouthOpen = useMouthOpen(talking)
  const look = useMemo(() => {
    if (actor === 'hero') {
      // As a child or a teenager, the hero has no helm or weapon yet, so no sword to rest a hand on: just themselves.
      const appearance = age ? { ...hero.appearance, hat: 'none' as const, heldItem: 'none' as const } : hero.appearance
      return { appearance, features: {} }
    }
    return actor !== 'wick' && state ? characterLook(actor, state) : null
  }, [actor, hero.appearance, state, age])
  // The hero and the redrawn cast stand in the three-quarter style; everyone else keeps the older figures for now.
  const styled = look !== null && hasStoryFigure(look.features)
  const figure = useMemo(() => {
    if (!look) {
      return null
    }
    const face = { expression: mood, blinking, talking: mouthOpen, inhaling, gaze }
    return litFigure(
      styled ? paintStoryFigure(look.appearance, pose, look.features, face, facing, blend) : paintFigure(look.appearance, pose, look.features, face, facing, detail),
      light,
    )
  }, [look, styled, pose, blend, mood, blinking, mouthOpen, inhaling, gaze, facing, light, detail])
  const anchors = useMemo(() => (look && styled ? storyFigureAnchors(look.appearance, look.features, pose) : undefined), [look, styled, pose])
  if (!figure) {
    return <PixelArt grid={WICK_PORTRAIT} className="actor-art" label="Wick" />
  }
  return (
    <>
      <PixelArt
        grid={figure}
        className={`actor-art${age ? ` age-${age}` : ''}`}
        label={actor === 'hero' ? hero.name : SPEAKER_NAMES[actor]}
      />
      {showMannerism && <Mannerism actor={actor} pose={pose} mirrored={styled ? facing === 'right' : facing === 'left'} anchors={anchors} />}
    </>
  )
}

/**
 * Which way each character looks: those on the left turn toward the right and those on the right toward the left, so
 * the cast faces each other. Whoever stands in the middle turns toward the speaker, or looks out when no one else talks.
 */
function facingOf(index: number, onStage: readonly Actor[], speaker: Speaker | null): StageFacing {
  const middle = (onStage.length - 1) / 2
  if (index < middle) {
    return 'right'
  }
  if (index > middle) {
    return 'left'
  }
  const speakerAt = speaker ? onStage.indexOf(speaker as Actor) : -1
  if (speakerAt === -1 || speakerAt === index) {
    return 'front'
  }
  return speakerAt < index ? 'left' : 'right'
}

interface StoryStageProps {
  staging: Staging
  speaker: Speaker | null
  hero: Hero
  /** Where each character stands with the hero, which can change how they look. */
  cast: CastState
  /** Whether the current line is still being typed out, so the speaker's mouth moves. */
  typing: boolean
  /** How old the hero is in this chapter: a child or a teenager in the Prologue, grown up otherwise. */
  heroAge?: 'child' | 'teen'
}

/** A soft pixel shadow on the ground under a figure's feet, so it stands in the scene instead of floating over it. */
function GroundShadow() {
  const feet = FIGURE_HEIGHT - 2
  return (
    <svg className="ground-shadow" viewBox={`0 0 ${FIGURE_WIDTH} ${FIGURE_HEIGHT}`} aria-hidden="true">
      <rect x={8} y={feet} width={16} height={1} />
      <rect x={6} y={feet + 1} width={20} height={1} />
    </svg>
  )
}

interface StageActorProps {
  actor: Actor
  /** Where they stand, as a percentage across the stage. */
  mark: number
  width: string
  /** Extra classes, each with a leading space: speaking, listening, or walking on or off. */
  className: string
  facing: StageFacing
  pose: Pose
  mood: Expression
  talking: boolean
  /** Whether to draw their habit, like Holt's pipe smoke, which they drop while speaking. */
  showMannerism: boolean
  swayDelay: number
  hero: Hero
  cast: CastState
  scene: SceneId
  heroAge?: 'child' | 'teen'
  onAnimationEnd?: () => void
}

/** One character on stage, standing at their mark, or walking on or off it. */
function StageActor({ actor, mark, width, className, facing, pose, mood, talking, showMannerism, swayDelay, hero, cast, scene, heroAge, onAnimationEnd }: StageActorProps) {
  return (
    <div
      className={`actor${className}`}
      style={{ left: `${mark}%`, width }}
      // Only the walk's own animation ends the walk, not the figure's breathing or swaying inside it.
      onAnimationEnd={(event) => event.target === event.currentTarget && onAnimationEnd?.()}
    >
      <GroundShadow />
      {/* Wick's older portrait can't breathe, so he sways gently instead. */}
      <div className={`actor-sway${actor === 'wick' ? ' swaying' : ''}`} style={{ animationDelay: `${swayDelay}s` }}>
        <ActorFigure
          actor={actor}
          pose={pose}
          mood={mood}
          talking={talking}
          hero={hero}
          cast={cast}
          age={actor === 'hero' ? heroAge : actor === 'wren' ? 'child' : undefined}
          facing={facing}
          light={SCENE_LIGHTS[scene]}
          showMannerism={showMannerism}
          detail={sceneDetail(scene)}
        />
      </div>
    </div>
  )
}

/** Where a pair stands in an animated moment: a step closer for the close-up, face to face for the kiss. */
const SHOT_MARKS: Record<Shot, readonly number[]> = { 'close-up': [44, 56], kiss: [45.5, 54.5] }

/** The moths that circle the pair in a kiss: where each starts on its loop, in seconds. */
const LOVE_MOTHS = [0, -0.8, -1.7, -2.5, -3.3, -4.2, -5]

/** Glowing moths looping round the two faces, each a little out of step with the others. */
function CirclingMoths() {
  return (
    <div className="love-moths" aria-hidden="true">
      {LOVE_MOTHS.map((delay, index) => (
        <span key={delay} className="love-moth" style={{ animationDelay: `${delay}s, ${delay - 1.4}s`, animationDuration: `${2.6 + (index % 3) * 0.4}s` }} />
      ))}
    </div>
  )
}

/** Brannoc's old coin, flipped without looking: it hangs spinning between the two faces, then lands on its edge. */
function SpinningCoin() {
  return (
    <div className="kiss-coin" aria-hidden="true">
      <span className="kiss-coin-face" />
    </div>
  )
}

/** Where shooting stars start across the top of the frame, as percentages, and when each falls, in seconds. */
const FALLING_STARS: readonly (readonly [number, number, number])[] = [
  [70, 16, 0.6],
  [42, 20, 2.1],
  [86, 24, 3.4],
  [58, 15, 4.8],
]

/** Stars falling over Tamsin's kiss, one after another, in the sky above the two of them. */
function FallingStars() {
  return (
    <div className="kiss-stars" aria-hidden="true">
      {FALLING_STARS.map(([left, top, delay]) => (
        <span key={delay} className="falling-star" style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${delay}s` }} />
      ))}
    </div>
  )
}

/** The touch that makes a kiss this couple's own, drawn among them as the camera holds on their faces. */
function KissFlourish({ flourish }: { flourish: Flourish }) {
  switch (flourish) {
    case 'moths':
      return <CirclingMoths />
    case 'coin':
      return <SpinningCoin />
    case 'stars':
      return null
  }
}

/** Plays the confession tune once, as the camera starts to push in. */
function useMomentMusic(shot: Shot | undefined) {
  const previous = useRef<Shot | undefined>(undefined)
  useEffect(() => {
    if (shot && !previous.current) {
      playSound('confession')
    }
    previous.current = shot
  }, [shot])
}

/** Which edge of the stage is nearer to a mark, for walking on or off. */
const nearerSide = (mark: number): 'left' | 'right' => (mark <= 50 ? 'left' : 'right')

/** Someone walking off the stage after their part in the scene is over. */
interface Leaver {
  actor: Actor
  /** Where they stood, as a percentage across the stage. */
  mark: number
}

/** Who is on stage, as last drawn: comparing it with the next line shows who walks off and who walks on. */
interface StagePresence {
  scene: SceneId
  cast: readonly Actor[]
  marks: readonly number[]
  leavers: readonly Leaver[]
  arrivers: readonly Actor[]
}

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Tracks the cast from line to line within a scene: anyone who drops out walks off toward the nearer edge, and anyone
 * new walks in from the side they'll stand on. A change of scene is a cut, so nobody walks then.
 */
function useStagePresence(scene: SceneId, onStage: readonly Actor[], marks: readonly number[]) {
  const [presence, setPresence] = useState<StagePresence>({ scene, cast: onStage, marks, leavers: [], arrivers: [] })
  const changed = presence.scene !== scene || presence.cast.join() !== onStage.join()
  if (changed) {
    // Adjusting state while rendering, as React recommends for reacting to changed props: the walk starts on this draw.
    const walking = presence.scene === scene && !prefersReducedMotion()
    const leavers = walking
      ? [
          ...presence.leavers.filter(({ actor }) => !onStage.includes(actor)),
          ...presence.cast.filter((actor) => !onStage.includes(actor)).map((actor) => ({ actor, mark: presence.marks[presence.cast.indexOf(actor)] })),
        ]
      : []
    const arrivers = walking ? onStage.filter((actor) => !presence.cast.includes(actor)) : []
    setPresence({ scene, cast: onStage, marks, leavers, arrivers })
  } else if (presence.marks.join() !== marks.join()) {
    setPresence({ ...presence, marks })
  }
  const walkedOff = useCallback((actor: Actor) => setPresence((current) => ({ ...current, leavers: current.leavers.filter((leaver) => leaver.actor !== actor) })), [])
  const walkedIn = useCallback((actor: Actor) => setPresence((current) => ({ ...current, arrivers: current.arrivers.filter((arriver) => arriver !== actor) })), [])
  return { leavers: changed ? [] : presence.leavers, arrivers: changed ? [] : presence.arrivers, walkedOff, walkedIn }
}

/** The scene a story line plays out in: a setting with a little life in it, and the cast standing in front. */
function StoryStage({ staging, speaker, hero, cast, typing, heroAge }: StoryStageProps) {
  const { scene, cast: onStage, shot, flourish } = staging
  const marks = (shot && onStage.length === 2 ? SHOT_MARKS[shot] : STAGE_MARKS[onStage.length]) ?? []
  const { leavers, arrivers, walkedOff, walkedIn } = useStagePresence(scene, onStage, marks)
  useMomentMusic(shot)
  // Figures are sized so their pixels match the scene's exactly.
  const figureWidth = `${(FIGURE_WIDTH / scenePixelsAcross(scene)) * 100}%`
  return (
    <div className={`story-stage-scene${shot ? ` shot-${shot}` : ''}`}>
      {/* In an animated moment the camera pushes in on the faces; otherwise it holds still. */}
      <div className="stage-camera">
        {/* A new place fades in, so each change of scene reads as a cut. */}
        <div key={scene} className="scene-backdrop" style={{ transform: `scale(${cameraZoom(scene)})` }}>
          {scene === 'market' ? (
            <MarketScene merchantPleased={false} />
          ) : (
            <PaintedSetting scene={scene} />
          )}
        </div>
        {onStage.map((actor, index) => {
          const arriving = arrivers.includes(actor) ? nearerSide(marks[index]) : null
          return (
            <StageActor
              key={`${scene}-${actor}`}
              actor={actor}
              mark={marks[index]}
              width={figureWidth}
              className={`${speaker === actor ? ' speaking' : speaker && speaker !== 'narrator' ? ' listening' : ''}${arriving ? ` walk-on-${arriving}` : ''}`}
              // Walking on, they face the way they're going; once there, they face the others.
              facing={arriving ? (arriving === 'left' ? 'right' : 'left') : facingOf(index, onStage, speaker)}
              pose={staging.poses[actor]}
              mood={staging.moods[actor]}
              talking={typing && speaker === actor}
              showMannerism={speaker !== actor}
              swayDelay={-index * 0.9}
              hero={hero}
              cast={cast}
              scene={scene}
              heroAge={heroAge}
              onAnimationEnd={arriving ? () => walkedIn(actor) : undefined}
            />
          )
        })}
        {leavers.map(({ actor, mark }) => {
          const side = nearerSide(mark)
          return (
            <StageActor
              key={`${scene}-${actor}-leaving`}
              actor={actor}
              mark={mark}
              width={figureWidth}
              className={` walk-off-${side}`}
              facing={side}
              pose="stand"
              mood={staging.moods[actor]}
              talking={false}
              showMannerism
              swayDelay={0}
              hero={hero}
              cast={cast}
              scene={scene}
              heroAge={heroAge}
              onAnimationEnd={() => walkedOff(actor)}
            />
          )
        })}
        {shot === 'kiss' && flourish && <KissFlourish flourish={flourish} />}
      </div>
      {/* The sky isn't in the close-up's frame, so falling stars are drawn over it rather than in the scene. */}
      {shot === 'kiss' && flourish === 'stars' && <FallingStars />}
      <div className="cinema-bar top" aria-hidden="true" />
      <div className="cinema-bar bottom" aria-hidden="true" />
    </div>
  )
}

export default StoryStage
