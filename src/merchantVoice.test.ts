import { describe, expect, it } from 'vitest'
import { newGame } from './game'
import { EMPTY_ROSTER, activeHero, addHero, newHeroDraft, type Hero } from './hero'
import { merchantVoice, stallIsEmpty } from './merchantVoice'
import { CHAPTERS, markRead, newStoryState, type StoryState } from './story'
import { SHOP_ITEMS } from './wares'

const TODAY = '2026-12-03'

function heroWith(story: StoryState, coins = 0): Hero {
  const hero = activeHero(addHero(EMPTY_ROSTER, { ...newHeroDraft(), name: 'Tester' }, newGame(TODAY)))!
  return { ...hero, story, game: { ...hero.game, coins } }
}

/** Every chapter up to and including the given one, read in order. */
function readThrough(chapterId: string): StoryState {
  let story = newStoryState()
  for (const chapter of CHAPTERS) {
    story = markRead(story, chapter.id)
    if (chapter.id === chapterId) {
      return story
    }
  }
  throw new Error(`No chapter ${chapterId}`)
}

const beforeReveal = readThrough('under-the-town')
const afterReveal = readThrough('the-moths-name')
const cheapest = [...SHOP_ITEMS].filter((item) => item.minLevel <= 1 && item.rarity !== 'legendary').sort((a, b) => a.price - b.price)[0]

describe('the Merchant tab after Wick is unmasked', () => {
  it('Wick keeps his stall until the reveal chapter is read', () => {
    expect(stallIsEmpty(beforeReveal)).toBe(false)
    expect(merchantVoice(beforeReveal).name).toBe('Wick, the Lantern Merchant')
  })

  it('the stall stands empty once it is read, with his card on the counter', () => {
    expect(stallIsEmpty(afterReveal)).toBe(true)
    const voice = merchantVoice(afterReveal)
    expect(voice.name).toBe('Wick’s empty stall')
    for (const greeting of voice.greetings) {
      expect(greeting).toContain('Closed for the season. The old price still stands, my friend.')
    }
  })

  it('nobody speaks as Wick at the empty stall', () => {
    const voice = merchantVoice(afterReveal)
    const hero = heroWith(afterReveal, 10_000)
    const lines = [
      ...voice.greetings,
      voice.describe(cheapest, hero, TODAY),
      voice.thanks(cheapest, (options) => options.join(' ')),
      voice.somethingElse,
      voice.rare([]),
      ...Object.values(voice.browse).map(({ reply }) => reply),
    ]
    // Only his written cards still talk, so quoted words don't count.
    for (const line of lines) {
      expect(line.replace(/“[^”]*”/g, '')).not.toMatch(/\b(I|I’m|I’ll|me|my) /)
    }
  })

  it('things can still be bought, paid into the coin box at the old price', () => {
    const voice = merchantVoice(afterReveal)
    const hero = heroWith(afterReveal, 10_000)
    expect(voice.buyLabel(cheapest)).toBe(`Pay ${cheapest.price} coins into the box`)
    expect(voice.describe(cheapest, hero, TODAY)).toContain(`The price card says ${cheapest.price} coins.`)
  })

  it('the townsfolk stop praising Wick and notice he has gone', () => {
    const chatter = merchantVoice(afterReveal).chatter
    expect(chatter).not.toContain('Wick’s prices are robbery, I tell you.')
    expect(chatter.some((line) => /Wick, gone\?/.test(line))).toBe(true)
  })
})
