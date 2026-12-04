import { useMemo } from 'react'
import type { Appearance } from './hero'
import {
  FAR_STREET_LINE,
  HOUSE_WINDOWS,
  MARKET_DETAIL,
  MARKET_HEIGHT,
  MARKET_PIXEL,
  MARKET_WIDTH,
  STALL_LANTERN_SPOT,
  STRING_LANTERN_SPOTS,
  WICK_EYES,
  WICK_HANDS,
  dayPhase,
  isLamplit,
  paintFarStreet,
  paintHouseWindow,
  paintNearStreet,
  paintStallLantern,
  paintStringLantern,
  paintTownsperson,
  paintWickGlove,
  type DayPhase,
  type Townsperson,
} from './marketPixels'
import { PixelGrid, toRuns, type PixelRun } from './pixel'
import { cachedImage } from './pixelImage'
import { paintStoryFigure } from './storyFigures'
import { useHour } from './useHour'

const SCENE_WIDTH = MARKET_WIDTH * MARKET_PIXEL
const SCENE_HEIGHT = MARKET_HEIGHT * MARKET_PIXEL

/**
 * Townsfolk crossing the far street: how they look, how far down the pavement they walk (later lanes are nearer, so
 * they're listed back to front), duration (s), delay (s), and direction.
 */
const PASSERSBY: readonly (Townsperson & { lane: number; duration: number; delay: number; reverse: boolean })[] = [
  { extra: 'staff', cloak: '#2a3242', lane: 0, duration: 34, delay: -20, reverse: true },
  { extra: 'none', cloak: '#26301f', lane: 1, duration: 38, delay: -30, reverse: true },
  { extra: 'basket', cloak: '#3e2a1c', lane: 2, duration: 26, delay: -4, reverse: false },
  { extra: 'none', cloak: '#3e1e1e', lane: 4, duration: 30, delay: -12, reverse: false },
]

const WICK_GLOVE = toRuns(paintWickGlove())

/** Draws a little fine-pixel sprite from rows of letters; dots are empty. */
function sprite(rows: readonly string[], colors: Record<string, string>): PixelRun[] {
  const grid = new PixelGrid(rows[0].length, rows.length)
  rows.forEach((row, y) =>
    [...row].forEach((letter, x) => {
      if (colors[letter]) {
        grid.set(x, y, colors[letter])
      }
    }),
  )
  return toRuns(grid)
}

/** One of Wick's eyes: a narrow almond of light, hottest in the middle. */
const EYE = sprite(['.aaaa.', 'abccba', '.abba.', '..aa..'], { a: '#c8903a', b: '#ffd98a', c: '#fff6d8' })

/** The faint light his eyes cast on the inside of the hood. */
const EYE_GLOW = sprite(
  ['...aaaa...', '.aabbbbaa.', 'abbbbbbbba', 'abbbbbbbba', '.aabbbbaa.', '...aaaa...'],
  { a: '#7a5a30', b: '#ffcf6b' },
)

/** A moth: pale wings spread either side of a dark body. */
const MOTH = sprite(['aa..aa', 'abccba', '.acca.', '..cc..'], { a: '#b8ac90', b: '#e8dcc0', c: '#4a3a2a' })

/** Where each moth circles the stall lantern, in pixels from its middle, and how far into its loop it starts. */
const LANTERN_MOTHS = [
  { dx: -7, dy: -3, delay: 0 },
  { dx: 6, dy: 1, delay: -1.3 },
  { dx: -2, dy: 7, delay: -2.6 },
]

/** Fog thickening toward the viewer at night, a thin mist at dawn and dusk, and none by day. */
const FOG_DENSITY: Record<DayPhase, number> = { night: 1, dawn: 0.6, dusk: 0.5, day: 0 }

const glowRings = new Map<number, PixelRun[]>()

/** Ordered dither thresholds, so a glow's edge thins out in a fine checker rather than stopping hard. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

/** A pixel circle of lamplight in fine pixels, its outer edge dithered away, painted once per size. */
function glowRing(radius: number): PixelRun[] {
  let runs = glowRings.get(radius)
  if (!runs) {
    const ring = new PixelGrid(radius * 2, radius * 2, MARKET_DETAIL)
    const size = ring.pixelWidth
    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        const distance = Math.hypot(px + 0.5 - size / 2, py + 0.5 - size / 2) / (size / 2)
        // Solid inside, then a band at the rim where fewer and fewer pixels are lit.
        const fade = (1 - distance) / 0.25
        if (distance <= 1 && fade > BAYER[(py % 4) * 4 + (px % 4)] / 16) {
          ring.setPixel(px, py, '#ffc46b')
        }
      }
    }
    runs = toRuns(ring)
    glowRings.set(radius, runs)
  }
  return runs
}

/** Fog thickening toward the viewer, in hard bands rather than a smooth fade. */
const FOG_BANDS = [
  { top: 220, height: 30, opacity: 0.08 },
  { top: 250, height: 40, opacity: 0.16 },
  { top: 290, height: 40, opacity: 0.26 },
  { top: 330, height: 30, opacity: 0.36 },
]

interface PixelsProps {
  runs: readonly PixelRun[]
  /** Where the layer's top-left pixel sits, in scene units. */
  x?: number
  y?: number
  className?: string
}

/** One fine pixel of the market's sprites, in scene units. */
const FINE_PIXEL = MARKET_PIXEL / MARKET_DETAIL

/** A pixel layer drawn at the scene's fine pixel size. */
function Pixels({ runs, x = 0, y = 0, className }: PixelsProps) {
  return (
    <g className={className} transform={`translate(${x} ${y}) scale(${FINE_PIXEL})`}>
      {runs.map((run) => (
        <rect key={`${run.x}-${run.y}`} x={run.x} y={run.y} width={run.width} height={1} fill={run.color} />
      ))}
    </g>
  )
}

/** A soft lamp glow as stepped rings of light, each a little brighter toward the flame. */
function Glow({ cx, cy, radii }: { cx: number; cy: number; radii: readonly number[] }) {
  return (
    <>
      {radii.map((radius) => (
        <Pixels key={radius} runs={glowRing(radius)} x={(cx - radius) * MARKET_PIXEL} y={(cy - radius) * MARKET_PIXEL} className="lamp-glow" />
      ))}
    </>
  )
}

interface MarketSceneProps {
  /** Brightens the merchant's eyes for a moment, e.g. after a sale. */
  merchantPleased: boolean
  /**
   * Who keeps the stall: Wick; nobody, once he has gone (his card and coin box on the counter, his lantern out unless
   * `lanternLit`); or the hero, after taking his place.
   */
  keeper?: 'wick' | 'nobody' | Appearance
  /** Keeps the stall lantern burning with nobody there to light it. */
  lanternLit?: boolean
  /** Filling a tall screen, so it crops off the sky rather than the stall and counter. */
  fillScreen?: boolean
}

/** The market seen from in front of Wick's stall, in pixel art, at the real time of day. */
function MarketScene({ merchantPleased, keeper = 'wick', lanternLit = false, fillScreen = false }: MarketSceneProps) {
  const hour = useHour()
  const phase = dayPhase(hour)
  const lamplit = isLamplit(phase)
  // The sun moves through the day, so daytime skies are painted per hour.
  const far = cachedImage(phase === 'day' ? `far-day-${hour}` : `far-${phase}`, () => paintFarStreet(phase, hour))
  const merchantGone = keeper !== 'wick'
  const near = cachedImage(`near-${phase}-${typeof keeper === 'string' ? keeper : JSON.stringify(keeper)}`, () =>
    paintNearStreet(phase, typeof keeper === 'string' ? keeper : paintStoryFigure(keeper, 'stand', {}, { expression: 'happy' }, 'front')),
  )
  const stallLit = lamplit && (keeper !== 'nobody' || lanternLit)
  const sprites = useMemo(
    () => ({
      stringLantern: toRuns(paintStringLantern(phase)),
      stallLantern: toRuns(paintStallLantern(phase, stallLit)),
      windows: HOUSE_WINDOWS.map(({ width, height, glass }) => toRuns(paintHouseWindow(width, height, glass, phase))),
      townsfolk: PASSERSBY.map((person) => toRuns(paintTownsperson(person, phase))),
    }),
    [phase, stallLit],
  )
  return (
    <svg
      className="market-scene"
      viewBox={`0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}`}
      preserveAspectRatio={`xMid${fillScreen ? 'YMax' : 'YMid'} slice`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <image href={far} width={SCENE_WIDTH} height={SCENE_HEIGHT} className="street-layer" />

      {/* Townsfolk walking along the far pavement, seen through the open back of the stall */}
      {PASSERSBY.map(({ lane, duration, delay, reverse }, index) => (
        <g key={lane} transform={`translate(0 ${(FAR_STREET_LINE + 1 + lane) * MARKET_PIXEL})`}>
          <g
            className="passerby"
            style={{ animationDuration: `${duration}s`, animationDelay: `${delay}s`, animationDirection: reverse ? 'reverse' : 'normal' }}
          >
            <Pixels runs={sprites.townsfolk[index]} x={-18} y={-40} />
          </g>
        </g>
      ))}

      <image href={near} width={SCENE_WIDTH} height={SCENE_HEIGHT} className="street-layer" />

      {/* Lit windows in both houses */}
      {HOUSE_WINDOWS.map(({ left, top, width, flicker }, index) =>
        [left, MARKET_WIDTH - left - width].map((x) => (
          <Pixels
            key={`${index}-${x}`}
            runs={sprites.windows[index]}
            x={x * MARKET_PIXEL}
            y={top * MARKET_PIXEL}
            className={flicker && lamplit ? 'flicker-slow' : undefined}
          />
        )),
      )}

      {/* Lanterns on the string across the street */}
      {STRING_LANTERN_SPOTS.map(([x, y], index) => (
        <g key={x} className={lamplit ? (index % 2 ? 'flicker' : 'flicker-slow') : undefined}>
          {lamplit && <Glow cx={x} cy={y + 3} radii={[6, 4]} />}
          <Pixels runs={sprites.stringLantern} x={(x - 2) * MARKET_PIXEL} y={y * MARKET_PIXEL} />
        </g>
      ))}

      {/* Wick's gloved hands on the counter; now and then he rubs them together, pleased with himself */}
      {!merchantGone &&
        WICK_HANDS.map(([x, y], index) => (
          <g key={x} className={index ? 'glove-right' : 'glove-left'}>
            <Pixels runs={WICK_GLOVE} x={(x - 6) * MARKET_PIXEL} y={(y - 4) * MARKET_PIXEL} />
          </g>
        ))}

      {/* Wick's eyes: the face is never seen, only these */}
      {!merchantGone && (
        <g className={`merchant-eyes${merchantPleased ? ' pleased' : ''}`}>
          {WICK_EYES.map(([x, y]) => (
            <g key={x}>
              <Pixels runs={EYE_GLOW} x={(x - 1) * MARKET_PIXEL} y={(y - 1) * MARKET_PIXEL} className="eye-glow" />
              <g className="merchant-eye">
                <Pixels runs={EYE} x={x * MARKET_PIXEL} y={y * MARKET_PIXEL} />
              </g>
            </g>
          ))}
        </g>
      )}

      {/* The lantern lighting the stall */}
      <g className={stallLit ? 'flicker' : undefined}>
        {stallLit && <Glow cx={STALL_LANTERN_SPOT[0] + 3} cy={STALL_LANTERN_SPOT[1] + 5} radii={[22, 15, 9]} />}
        <Pixels runs={sprites.stallLantern} x={STALL_LANTERN_SPOT[0] * MARKET_PIXEL} y={STALL_LANTERN_SPOT[1] * MARKET_PIXEL} />
      </g>
      {/* Moths drawn to the stall lantern, as moths are */}
      {stallLit &&
        LANTERN_MOTHS.map(({ dx, dy, delay }) => (
          <g key={delay} transform={`translate(${(STALL_LANTERN_SPOT[0] + 3 + dx) * MARKET_PIXEL} ${(STALL_LANTERN_SPOT[1] + 4 + dy) * MARKET_PIXEL})`}>
            <g className="moth" style={{ animationDelay: `${delay}s` }}>
              <Pixels runs={MOTH} x={-3 * FINE_PIXEL} y={-FINE_PIXEL} />
            </g>
          </g>
        ))}

      {FOG_DENSITY[phase] > 0 && (
        <g className="market-fog">
          {FOG_BANDS.map(({ top, height, opacity }) => (
            <rect key={top} y={top} width={SCENE_WIDTH} height={height} fill={phase === 'night' ? '#3a3340' : '#c8b8c8'} opacity={opacity * FOG_DENSITY[phase]} />
          ))}
        </g>
      )}
    </svg>
  )
}

export default MarketScene
