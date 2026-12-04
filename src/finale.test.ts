import { describe, expect, it } from 'vitest'
import { meets } from './cast'
import { FINALE_CHAPTER, applyFinale, finaleEnding } from './finale'
import { newGame } from './game'
import { EMPTY_ROSTER, activeHero, addHero, eyeChoices, newHeroDraft, type Hero } from './hero'
import { merchantVoice, stallIsEmpty } from './merchantVoice'
import { CHAPTERS, castState, chapterScript, chooseOption, markRead, newStoryState, type StoryState } from './story'

const TODAY = '2026-12-04'
const finale = CHAPTERS.find(({ id }) => id === FINALE_CHAPTER)!

/** A hero who has read everything before the finale, having taken `date` to the Harvest Fair. */
function storyBeforeFinale(date: 'morwen' | 'brannoc' | 'tamsin'): StoryState {
  let story = newStoryState()
  for (const chapter of CHAPTERS) {
    if (chapter.id === FINALE_CHAPTER) {
      return story
    }
    // Choose the fair date, and otherwise the first option on offer, so the right people ride with the hero.
    const options = chapter.choice?.options.filter((option) => !option.when || meets(option.when, castState(story))) ?? []
    const option = chapter.id === 'harvest-fair' ? options.find(({ id }) => id === date) : options[0]
    if (option) {
      story = chooseOption(story, chapter.id, option.id)
    }
    story = markRead(story, chapter.id)
  }
  throw new Error('No finale')
}

function heroWith(story: StoryState): Hero {
  const hero = activeHero(addHero(EMPTY_ROSTER, { ...newHeroDraft(), name: 'Tester' }, newGame(TODAY)))!
  return { ...hero, story, game: { ...hero.game, coins: 250 }, holdings: { ...hero.holdings, buildings: { pine: 2, hut: 1 } } }
}

/** The finale's lines, as played after a given choice. */
function linesAfter(story: StoryState, optionId: string): string[] {
  const chosen = chooseOption(story, FINALE_CHAPTER, optionId)
  return chapterScript(finale, optionId, castState(chosen, FINALE_CHAPTER)).lines.map(({ text }) => text)
}

describe('the finale: Wick’s four prices', () => {
  it('opens as soon as the Lantern Citadel chapter is read, with no siege of its own', () => {
    expect(finale.unlockedBy).toBeUndefined()
    expect(finale.streakNeeded).toBeUndefined()
    expect(CHAPTERS[CHAPTERS.indexOf(finale) - 1].id).toBe('the-lantern-citadel')
  })

  it('offers four prices, and the one who is chained by the window is your Harvest Fair date', () => {
    for (const date of ['morwen', 'brannoc', 'tamsin'] as const) {
      const story = storyBeforeFinale(date)
      const cast = castState(story, FINALE_CHAPTER)
      const offered = finale.choice!.options.filter((option) => !option.when || meets(option.when, cast)).map(({ id }) => id)
      expect(offered).toEqual(['let-go', 'pay', 'take-place', `kill-${date}`])
    }
  })

  it('asks before the two prices that change the game itself', () => {
    const warned = finale.choice!.options.filter(({ warning }) => warning).map(({ id }) => id)
    expect(warned).toEqual(['pay', 'kill-morwen', 'kill-brannoc', 'kill-tamsin'])
  })

  it('paying the old price really takes every coin and every building, and nothing else', () => {
    const hero = heroWith(storyBeforeFinale('tamsin'))
    const after = applyFinale(hero, 'pay')
    expect(after.game.coins).toBe(0)
    expect(after.holdings.buildings).toEqual({})
    expect(after.holdings.gear).toEqual(hero.holdings.gear)
    expect(after.game.totalXp).toBe(hero.game.totalXp)
    expect(after.appearance).toEqual(hero.appearance)
  })

  it('putting out his light leaves it in your eyes, and the eye colour can no longer be changed', () => {
    const hero = heroWith(storyBeforeFinale('morwen'))
    const after = applyFinale(hero, 'kill')
    expect(after.appearance.eyes).toBe('lantern')
    expect(after.game.coins).toBe(250)
    expect(eyeChoices('lantern').map(({ id }) => id)).toEqual(['lantern'])
    expect(eyeChoices('blue').map(({ id }) => id)).not.toContain('lantern')
  })

  it('putting out his light drives your Harvest Fair date away, and Tamsin names no stars without her', () => {
    const story = storyBeforeFinale('tamsin')
    const killed = chooseOption(story, FINALE_CHAPTER, 'kill-tamsin')
    expect(finaleEnding(killed)).toBe('kill')
    expect(castState(markRead(killed, FINALE_CHAPTER)).tamsin.standing).toBe('free')
    expect(castState(markRead(killed, FINALE_CHAPTER)).wick.standing).toBe('dead')
    const lines = linesAfter(story, 'kill-tamsin')
    expect(lines.some((line) => line.includes('names a star'))).toBe(false)
    expect(lines.some((line) => line.includes('That little one’s Wren'))).toBe(false)
  })

  it('every other ending lets Tamsin name her first star for someone who lived', () => {
    const story = storyBeforeFinale('morwen')
    for (const optionId of ['let-go', 'pay', 'take-place', 'kill-morwen']) {
      expect(linesAfter(story, optionId).some((line) => line.includes('For the first time, it is for someone who lived.'))).toBe(true)
    }
  })

  it('each ending closes on its own last scene', () => {
    const story = storyBeforeFinale('brannoc')
    expect(linesAfter(story, 'let-go').join(' ')).toContain('a man in gloves who gave her a toffee')
    expect(linesAfter(story, 'pay').join(' ')).toContain('Your kingdom is only a field again.')
    expect(linesAfter(story, 'take-place').join(' ')).toContain('The hand on the new price cards is yours')
    expect(linesAfter(story, 'kill-brannoc').join(' ')).toContain('It burns a little brighter whenever you walk by.')
  })
})

describe('the Merchant tab after the finale', () => {
  const before = storyBeforeFinale('tamsin')
  const after = (optionId: string) => markRead(chooseOption(before, FINALE_CHAPTER, optionId), FINALE_CHAPTER)

  it('stays Wick’s empty stall if you let him go or paid him', () => {
    for (const optionId of ['let-go', 'pay']) {
      const voice = merchantVoice(after(optionId))
      expect(voice.keeper).toBe('nobody')
      expect(voice.lanternLit).toBe(false)
    }
  })

  it('becomes your own stall, with Wick’s voice in the lantern, if you took his place', () => {
    const story = after('take-place')
    expect(stallIsEmpty(story)).toBe(false)
    const voice = merchantVoice(story)
    expect(voice.keeper).toBe('hero')
    expect(voice.greetings.every((line) => line.includes('From the lantern') || line.includes('The lantern'))).toBe(true)
  })

  it('stays empty, but its lantern lights itself, if you put out his light', () => {
    const voice = merchantVoice(after('kill-tamsin'))
    expect(voice.keeper).toBe('nobody')
    expect(voice.lanternLit).toBe(true)
  })
})
