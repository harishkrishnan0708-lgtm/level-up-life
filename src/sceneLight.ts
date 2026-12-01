import { MARKET_HEIGHT } from './marketPixels'
import { PixelGrid } from './pixel'
import type { SceneId } from './story'
import { HIGH_DETAIL, SCENE_HEIGHT } from './storyScenes'

/** The light a scene casts on the people standing in it: a colour, and how strongly it tints them (0 to 1). */
export interface SceneLight {
  color: string
  strength: number
}

/** Each setting's light, matched to its sky: moonlight at night, embers at the fen, a red glare under the volcano. */
export const SCENE_LIGHTS: Record<SceneId, SceneLight> = {
  'bone-desert': { color: '#ffc890', strength: 0.25 },
  'burned-gate': { color: '#e0a0a8', strength: 0.3 },
  'burned-village': { color: '#b0b4c8', strength: 0.35 },
  'camp-night': { color: '#8090c8', strength: 0.45 },
  'camp-raid': { color: '#7a80b0', strength: 0.5 },
  'harvest-fair': { color: '#ffc890', strength: 0.25 },
  'lantern-citadel': { color: '#b08aa0', strength: 0.4 },
  'lantern-hall': { color: '#ffd090', strength: 0.3 },
  'cinder-fen': { color: '#d08a70', strength: 0.45 },
  dungeon: { color: '#9090b0', strength: 0.45 },
  'elven-forest': { color: '#a0e0d8', strength: 0.3 },
  'fort-cellar': { color: '#b09890', strength: 0.4 },
  'fort-yard': { color: '#e0a8a0', strength: 0.3 },
  'harrow-ford': { color: '#c8c8c0', strength: 0.2 },
  'keep-courtyard': { color: '#d8e0f0', strength: 0.15 },
  'keep-hall': { color: '#c0bcc8', strength: 0.25 },
  market: { color: '#d8b8a0', strength: 0.35 },
  'moth-hill': { color: '#8890d0', strength: 0.45 },
  'salt-road': { color: '#fff4e0', strength: 0.05 },
  'steppe-camp': { color: '#ffb080', strength: 0.3 },
  'volcano-fortress': { color: '#e07050', strength: 0.45 },
  'war-circle': { color: '#ffa070', strength: 0.3 },
}

/** A figure as it looks standing in a scene's light: every colour multiplied by the light. */
export function litFigure(figure: PixelGrid, { color, strength }: SceneLight): PixelGrid {
  const light = [1, 3, 5].map((start) => 1 - strength + (strength * parseInt(color.slice(start, start + 2), 16)) / 255)
  const lit = figure.blank()
  figure.cells.forEach((cell, index) => {
    if (cell) {
      lit.cells[index] = `#${[1, 3, 5]
        .map((start, channel) => Math.round(parseInt(cell.slice(start, start + 2), 16) * light[channel]))
        .map((value) => value.toString(16).padStart(2, '0'))
        .join('')}`
    }
  })
  return lit
}

/**
 * How far the camera zooms into a scene, toward the ground at the bottom middle. The market is painted taller than the
 * other settings, so it zooms in further and the cast stands the same size everywhere.
 */
export function cameraZoom(scene: SceneId): number {
  return scene === 'market' ? 1.5 : 1.25
}

/**
 * How many of the scene's pixels show across the square stage. The scenes are cropped to a square at their full height
 * and then zoomed, so figures drawn at this scale have pixels exactly the size of the scene's.
 */
export function scenePixelsAcross(scene: SceneId): number {
  return (scene === 'market' ? MARKET_HEIGHT : SCENE_HEIGHT) / cameraZoom(scene)
}

/** The scenes repainted at double detail so far; the rest follow, a few at a time. */
const HIGH_DETAIL_SCENES: ReadonlySet<SceneId> = new Set(['lantern-citadel', 'camp-night', 'camp-raid', 'harvest-fair', 'fort-yard', 'fort-cellar', 'keep-hall', 'keep-courtyard', 'cinder-fen', 'bone-desert', 'volcano-fortress', 'moth-hill', 'lantern-hall', 'war-circle', 'steppe-camp', 'salt-road', 'harrow-ford', 'elven-forest', 'dungeon', 'burned-village', 'burned-gate'])

/** How finely each scene is painted, so figures not yet redrawn can be drawn at the same detail. */
export function sceneDetail(scene: SceneId): number {
  return HIGH_DETAIL_SCENES.has(scene) ? HIGH_DETAIL : 1
}
