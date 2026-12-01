import { useMemo } from 'react'
import type { Appearance } from './hero'
import PixelArt from './PixelArt'
import { paintStoryFigure, storyPortraitView, type PortraitFraming } from './storyFigures'

interface PortraitProps {
  appearance: Appearance
  className?: string
  /** Accessible description; leave out when the hero's name is already shown next to the portrait. */
  label?: string
  /** Which way the hero is turned: toward the viewer's left (usual) or right. */
  facing?: 'left' | 'right'
  /** 'face' zooms in on the head, for small avatars; 'full' shows the hero head to toe. */
  framing?: PortraitFraming
}

const PORTRAIT_FACE = { expression: 'neutral' as const }

/** The hero as they look in the story, turned three-quarters, drawn as crisp SVG rectangles so it stays sharp at any size. */
function Portrait({ appearance, className, label, facing = 'left', framing = 'face' }: PortraitProps) {
  const grid = useMemo(() => paintStoryFigure(appearance, 'stand', {}, PORTRAIT_FACE, facing), [appearance, facing])
  const viewBox = useMemo(() => storyPortraitView(appearance, grid, framing, facing), [appearance, grid, framing, facing])
  return <PixelArt grid={grid} className={className} label={label} viewBox={viewBox} />
}

export default Portrait
