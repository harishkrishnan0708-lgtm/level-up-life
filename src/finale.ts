import type { Hero } from './hero'
import type { StoryState } from './story'

/** The last chapter of the Chronicle, where Wick names his four prices. */
export const FINALE_CHAPTER = 'the-ultimatum'

/** Which of Wick's four prices the hero paid. */
export type FinaleEnding = 'let-go' | 'pay' | 'take-place' | 'kill'

/** The ending the hero chose, or null before the finale. Putting out his light has one option per Harvest Fair date. */
export function finaleEnding(story: StoryState): FinaleEnding | null {
  const choice = story.choices[FINALE_CHAPTER]
  if (!choice) {
    return null
  }
  return choice.startsWith('kill-') ? 'kill' : (choice as FinaleEnding)
}

/**
 * What the finale's choice does to the game itself, beyond the story. Paying the old price really takes every coin and
 * every kingdom building; putting out Wick's light leaves his light in the hero's eyes for good.
 */
export function applyFinale(hero: Hero, ending: FinaleEnding): Pick<Hero, 'game' | 'holdings' | 'appearance'> {
  const { game, holdings, appearance } = hero
  switch (ending) {
    case 'pay':
      return { game: { ...game, coins: 0 }, holdings: { ...holdings, buildings: {} }, appearance }
    case 'kill':
      return { game, holdings, appearance: { ...appearance, eyes: 'lantern' } }
    default:
      return { game, holdings, appearance }
  }
}
