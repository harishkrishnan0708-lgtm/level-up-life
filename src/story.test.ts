import { describe, expect, it } from 'vitest'
import { meets, newCastState, type CastState } from './cast'
import { newGame } from './game'
import { EMPTY_ROSTER, activeHero, addHero, loadRoster, newHeroDraft, saveRoster, setHeroProgress } from './hero'
import { markBeaten, newWarRecord, rivalsInPlay } from './raids'
import { sanitizeWarRecord } from './siege'
import {
  CHAPTERS,
  ORIGINS,
  castState,
  chapterLabel,
  chapterScript,
  chapterStatus,
  chaptersFor,
  chooseOption,
  chooseOrigin,
  markRead,
  newStoryState,
  originPhrase,
  playMoments,
  sanitizeStoryState,
  stagingAt,
  storyScores,
  unlockHint,
} from './story'

const TODAY = '2026-10-20'
const firstChapter = CHAPTERS.find(({ id }) => id === 'lantern-man')!

function memoryStore() {
  const data = new Map<string, string>()
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value)
    },
  }
}

describe('the Chronicle', () => {
  it('keeps chapter 1 locked until the Old Watch Fort falls', () => {
    const story = newStoryState()
    expect(chapterStatus(firstChapter, newWarRecord(), story)).toBe('locked')
    const war = markBeaten(newWarRecord(), 'old-fort')
    expect(chapterStatus(firstChapter, war, story)).toBe('new')
    expect(chapterStatus(firstChapter, war, markRead(story, firstChapter.id))).toBe('read')
  })

  it('remembers each rival only once, in the order they fell', () => {
    const war = markBeaten(markBeaten(markBeaten(newWarRecord(), 'old-fort'), 'mordrake'), 'old-fort')
    expect(war.beaten).toEqual(['old-fort', 'mordrake'])
  })

  it('stops before the choice, then continues with the chosen replies', () => {
    const before = chapterScript(firstChapter, undefined)
    expect(before.lines).toHaveLength(before.choiceAt!)
    const after = chapterScript(firstChapter, 'enlist')
    expect(after.lines.length).toBeGreaterThan(before.lines.length)
    expect(after.lines.at(-1)?.speaker).toBe('wick')
  })

  it('makes choices final and counts what they say about the hero', () => {
    const merciful = chooseOption(newStoryState(), firstChapter.id, 'enlist')
    expect(chooseOption(merciful, firstChapter.id, 'hang')).toBe(merciful)
    expect(storyScores(merciful)).toMatchObject({ mercy: 1, allies: ['brannoc'] })
    expect(storyScores(chooseOption(newStoryState(), firstChapter.id, 'hang')).mercy).toBe(-1)
    expect(chooseOption(newStoryState(), firstChapter.id, 'not-an-option')).toEqual(newStoryState())
  })

  it('survives closing and reopening the app', () => {
    const store = memoryStore()
    let roster = addHero(EMPTY_ROSTER, { ...newHeroDraft(), name: 'Harish' }, newGame(TODAY))
    const hero = activeHero(roster)!
    const story = markRead(chooseOption(hero.story, firstChapter.id, 'release'), firstChapter.id)
    roster = setHeroProgress(roster, hero.id, { story, war: markBeaten(hero.war, 'old-fort') })
    saveRoster(store, roster)
    const reopened = activeHero(loadRoster(store, TODAY))!
    expect(reopened.story).toEqual(story)
    expect(reopened.war.beaten).toEqual(['old-fort'])
  })

  it('stages chapter 1 in the fort’s courtyard, its cellar, and the market on the road home', () => {
    const { lines } = chapterScript(firstChapter, 'enlist')
    const scenes = lines.map((_line, index) => stagingAt(lines, index).scene)
    expect(scenes[0]).toBe('fort-yard')
    expect(scenes).toContain('fort-cellar')
    expect(scenes.at(-1)).toBe('market')
    // Everyone who speaks is on stage when they do, apart from the narrator and Wick behind his stall.
    lines.forEach((line, index) => {
      if (line.speaker !== 'narrator' && line.speaker !== 'wick') {
        expect(stagingAt(lines, index).cast, `line ${index}`).toContain(line.speaker)
      }
    })
  })

  it('keeps Brannoc bound until he is taken into the army, and poses each speaker for their line', () => {
    const { lines } = chapterScript(firstChapter, 'enlist')
    const entrance = lines.findIndex((line) => line.cast?.includes('brannoc'))
    const freed = lines.findIndex((line) => line.poses?.brannoc === 'stand')
    expect(stagingAt(lines, entrance).poses.brannoc).toBe('bound')
    expect(stagingAt(lines, freed - 1).poses.brannoc).toBe('bound')
    expect(stagingAt(lines, freed + 1).poses.brannoc).toBe('stand')
    expect(stagingAt(lines, 1).poses).toMatchObject({ holt: 'point', hero: 'hand-on-hilt' })
    expect(stagingAt(lines, 2).poses.holt).toBe('arms-crossed')
  })

  it('gives each character a resting face, and lets a line change the speaker’s for that line only', () => {
    const { lines } = chapterScript(firstChapter, 'enlist')
    const joke = lines.findIndex((line) => line.text.includes('counting that one as a tactic'))
    expect(stagingAt(lines, 1).moods).toMatchObject({ holt: 'stern', hero: 'neutral' })
    expect(stagingAt(lines, joke).moods.holt).toBe('happy')
    expect(stagingAt(lines, joke + 1).moods.holt).toBe('stern')
  })

  it('drops damaged entries from the saved list of beaten rivals', () => {
    expect(sanitizeWarRecord({ beaten: ['old-fort', 7, 'old-fort'] }).beaten).toEqual(['old-fort'])
  })
})

describe('every written chapter', () => {
  const written = CHAPTERS.filter((chapter) => chapter.opening.length > 0)

  it('puts every speaker on stage when they speak, on every path through the chapter', () => {
    for (const chapter of written) {
      for (const option of chapter.choice?.options ?? [undefined]) {
        for (const ally of ['ally', 'free', 'dead'] as const) {
          // Try each path with the characters who might join the hero all standing the same way.
          const fresh = newCastState()
          const cast = { ...fresh, brannoc: { ...fresh.brannoc, standing: ally }, morwen: { ...fresh.morwen, standing: ally } }
          const { lines } = chapterScript(chapter, option?.id, cast)
          lines.forEach((line, index) => {
            if (line.speaker !== 'narrator' && line.speaker !== 'wick') {
              expect(stagingAt(lines, index).cast, `${chapter.id}/${option?.id}/${ally} line ${index}`).toContain(line.speaker)
            }
            // The stage has marked spots for up to four.
            expect(stagingAt(lines, index).cast.length).toBeLessThanOrEqual(4)
          })
        }
      }
    }
  })

  it('gives every choice an outcome for the Journal, and every chapter a summary', () => {
    for (const chapter of written) {
      expect(chapter.summary, chapter.id).toBeTruthy()
      for (const option of chapter.choice?.options ?? []) {
        expect(option.outcome, `${chapter.id}/${option.id}`).toBeTruthy()
      }
    }
  })
})

describe('chapter 2, the Grey Keep', () => {
  const greyKeep = CHAPTERS.find(({ id }) => id === 'grey-keep')!
  const beatBoth = markBeaten(markBeaten(newWarRecord(), 'old-fort'), 'mordrake')

  it('waits for chapter 1 and the interlude after it, even after Mordrake falls', () => {
    const interlude = CHAPTERS.find(({ id }) => id === 'around-the-fire')!
    const readOne = markRead(newStoryState(), 'lantern-man')
    expect(unlockHint(greyKeep, beatBoth, newStoryState())).toBe('Read “Around the Fire”')
    // The interlude opens from the hero's habits: a three-day streak.
    expect(chapterStatus(interlude, beatBoth, readOne, 2)).toBe('locked')
    expect(unlockHint(interlude, beatBoth, readOne, 2)).toBe('Reach a 3-day streak')
    expect(chapterStatus(interlude, beatBoth, readOne, 3)).toBe('new')
    expect(chapterStatus(greyKeep, beatBoth, readOne, 3)).toBe('locked')
    expect(chapterStatus(greyKeep, beatBoth, markRead(readOne, 'around-the-fire'), 3)).toBe('new')
  })

  it('lets Brannoc speak up only if he rides with the hero', () => {
    const brannocSpeaks = (choice: string) => {
      const story = markRead(chooseOption(newStoryState(), 'lantern-man', choice), 'lantern-man')
      return chapterScript(greyKeep, 'vassal', castState(story, 'grey-keep')).lines.some((line) => line.speaker === 'brannoc')
    }
    expect(brannocSpeaks('enlist')).toBe(true)
    expect(brannocSpeaks('release')).toBe(false)
    expect(brannocSpeaks('hang')).toBe(false)
  })

  it('remembers what became of Mordrake', () => {
    const afterChoice = (choice: string) => {
      const story = markRead(chooseOption(markRead(chooseOption(newStoryState(), 'lantern-man', 'enlist'), 'lantern-man'), 'grey-keep', choice), 'grey-keep')
      return castState(story).mordrake.standing
    }
    expect([afterChoice('vassal'), afterChoice('exile'), afterChoice('execute')]).toEqual(['ally', 'free', 'dead'])
  })
})

describe('chapter 3, Cinder Fen', () => {
  const throughChapterTwo = markRead(
    chooseOption(markRead(chooseOption(newStoryState(), 'lantern-man', 'enlist'), 'lantern-man'), 'grey-keep', 'vassal'),
    'grey-keep',
  )
  const afterFen = (choice: string) => castState(markRead(chooseOption(throughChapterTwo, 'cinder-fen', choice), 'cinder-fen'))

  it('begins a romance with Morwen only if the hero trusts her', () => {
    expect(afterFen('trust').morwen).toMatchObject({ standing: 'ally', romance: 1 })
    expect(afterFen('peace').morwen.romance).toBe(0)
    expect(afterFen('drive-out').morwen.romance).toBe(0)
  })

  it('clears the Ash Witch of suspicion, whatever the hero decides', () => {
    const fen = CHAPTERS.find(({ id }) => id === 'cinder-fen')!
    expect(fen.summary).toMatch(/never raising an army/)
    expect(afterFen('drive-out').morwen.known).toContain('morwen-oil')
  })
})

describe('chapter 4, the Red Steppe', () => {
  const steppe = CHAPTERS.find(({ id }) => id === 'red-steppe')!
  const throughChapterThree = (['lantern-man', 'grey-keep', 'cinder-fen'] as const).reduce(
    (story, chapter, index) => markRead(chooseOption(story, chapter, ['enlist', 'vassal', 'trust'][index]), chapter),
    newStoryState(),
  )

  it('lets Morwen name what the Moth is doing, if she hunts with the hero', () => {
    const lines = chapterScript(steppe, 'duel', castState(throughChapterThree, 'red-steppe')).lines
    expect(lines.some((line) => line.speaker === 'morwen' && line.text.includes('farming them'))).toBe(true)
  })

  it('remembers what became of Gorrak and his horde', () => {
    const after = (choice: string) => castState(markRead(chooseOption(throughChapterThree, 'red-steppe', choice), 'red-steppe')).gorrak.standing
    expect([after('duel'), after('hire'), after('disband')]).toEqual(['ally', 'ally', 'free'])
  })

  it('ends Act I with every rival armed by the Moth', () => {
    expect(steppe.summary).toMatch(/armed every side/)
  })
})

describe('interludes', () => {
  const nightWatch = CHAPTERS.find(({ id }) => id === 'night-watch')!
  const withMorwen: CastState = { ...newCastState(), morwen: { ...newCastState().morwen, standing: 'ally', romance: 1 } }

  it('offer staying up with Morwen only if she hunts the Moth with the hero', () => {
    const offered = (cast: CastState) => nightWatch.choice!.options.filter((option) => !option.when || meets(option.when, cast)).map(({ id }) => id)
    expect(offered(withMorwen)).toContain('stay')
    expect(offered(newCastState())).not.toContain('stay')
  })

  it('carry the romance a step further if the hero stays with her', () => {
    let story = newStoryState()
    for (const [chapter, choice] of [
      ['lantern-man', 'enlist'],
      ['around-the-fire', 'bird'],
      ['grey-keep', 'vassal'],
      ['cinder-fen', 'trust'],
      ['night-watch', 'stay'],
    ]) {
      story = markRead(chooseOption(story, chapter, choice), chapter)
    }
    expect(castState(story).morwen.romance).toBe(2)
    expect(castState(story).holt.known).toContain('holt-bird-son')
  })
})

it('lets someone who joins the hero during a chapter speak at its close', () => {
  const steppe = CHAPTERS.find(({ id }) => id === 'red-steppe')!
  const speaks = (choice: string) => chapterScript(steppe, choice).lines.some((line) => line.speaker === 'gorrak' && line.text.includes('slept so well'))
  expect(speaks('duel')).toBe(true)
  expect(speaks('disband')).toBe(false)
})

describe('Chapter 5, The Salt Road', () => {
  const road = CHAPTERS.find(({ id }) => id === 'salt-road')!
  const standing = (brannoc: 'ally' | 'free' | 'dead') => {
    const fresh = newCastState()
    return { ...fresh, brannoc: { ...fresh.brannoc, standing: brannoc } }
  }
  const script = (brannoc: 'ally' | 'free' | 'dead') => chapterScript(road, undefined, standing(brannoc)).lines.map(({ text }) => text).join(' ')
  const offered = (brannoc: 'ally' | 'free' | 'dead') =>
    road.choice!.options.filter((option) => !option.when || meets(option.when, standing(brannoc))).map(({ id }) => id)

  it('follows the rest of the story, in Act II', () => {
    expect(road.act).toBe(2)
    expect(CHAPTERS[CHAPTERS.indexOf(road) - 1].id).toBe('red-steppe')
    expect(rivalsInPlay([]).map(({ id }) => id)).not.toContain('salt-road')
    expect(rivalsInPlay(['red-steppe']).map(({ id }) => id)).toContain('salt-road')
  })

  it('plays out differently depending on what happened to Brannoc in Chapter 1, with choices to match', () => {
    expect(script('ally')).toContain('a tiny moth')
    expect(script('free')).toContain('Unarmed, on roads like these')
    expect(script('dead')).toContain('bought the Captain’s coin')
    expect(offered('ally')).toEqual(['tell-army', 'keep-quiet'])
    expect(offered('free')).toEqual(['enlist-late', 'let-go', 'law'])
    expect(offered('dead')).toEqual(['free-twenty', 'chain-twenty'])
  })

  it('calls back to earlier chapters on every path: the sentry count, the handwriting, and Holt’s counting', () => {
    for (const brannoc of ['ally', 'free', 'dead'] as const) {
      const { lines } = chapterScript(road, offered(brannoc)[0], standing(brannoc))
      const text = lines.map((line) => line.text).join(' ')
      expect(text).toContain('Thirty-two sentries')
      expect(text).toContain('Same hand as the Baron’s letters')
      expect(text).toContain('Two hundred and fifty-nine')
    }
  })

  it('sets up what comes next: the mint, the gate, a boy of nine, and Mordrake’s return', () => {
    const closing = (mordrake: 'ally' | 'free' | 'dead') => {
      const cast = { ...standing('ally'), mordrake: { ...newCastState().mordrake, standing: mordrake } }
      return chapterScript(road, 'tell-army', cast).lines.map(({ text }) => text).join(' ')
    }
    expect(closing('ally')).toContain('A mint needs fire')
    expect(closing('ally')).toContain('A good one opens quiet')
    expect(closing('ally')).toContain('Nine, I’d say')
    expect(closing('ally')).toContain('A moth has come')
    expect(closing('free')).toContain('an old man on a good horse')
    expect(closing('dead')).toContain('as the Baron told you')
  })

  it('never names Wick as the Moth', () => {
    expect(road.mothClues!.join(' ')).not.toMatch(/wick|lantern|market/i)
  })
})

describe('Chapter 6, The Secret Mint', () => {
  const mint = CHAPTERS.find(({ id }) => id === 'black-mint')!
  const withMordrake = (mordrake: 'ally' | 'free' | 'dead') => {
    const fresh = newCastState()
    return { ...fresh, mordrake: { ...fresh.mordrake, standing: mordrake }, brannoc: { ...fresh.brannoc, standing: 'ally' as const } }
  }

  it('comes after Chapter 5, against a rival that appears once Chapter 5 is read', () => {
    expect(CHAPTERS[CHAPTERS.indexOf(mint) - 1].id).toBe('salt-road')
    expect(rivalsInPlay(['red-steppe']).map(({ id }) => id)).not.toContain('black-mint')
    expect(rivalsInPlay(['red-steppe', 'salt-road']).map(({ id }) => id)).toContain('black-mint')
  })

  it('brings Mordrake back the way Chapter 2 left him, with the gate letter on every path', () => {
    for (const mordrake of ['ally', 'free', 'dead'] as const) {
      for (const option of mint.choice!.options) {
        const { lines } = chapterScript(mint, option.id, withMordrake(mordrake))
        const text = lines.map((line) => line.text).join(' ')
        expect(text, mordrake).toContain('Their gate is already mine')
        expect(text).toContain('The Counter')
        expect(text).toContain('Two hundred and seventy-one')
        lines.forEach((line, index) => {
          if (line.speaker !== 'narrator' && line.speaker !== 'wick') {
            expect(stagingAt(lines, index).cast, `${mordrake}/${option.id} line ${index}`).toContain(line.speaker)
          }
          expect(stagingAt(lines, index).cast.length).toBeLessThanOrEqual(4)
        })
        expect(lines.some((line) => line.speaker === 'mordrake')).toBe(mordrake !== 'dead')
      }
    }
  })

  it('pays off Chapter 5’s foreshadowing: fire, water, and men who don’t talk', () => {
    expect(mint.opening.map(({ text }) => text).join(' ')).toContain('Fire. Water. And men who don’t talk')
  })
})

describe('Interlude: Moths at Dusk', () => {
  const dusk = CHAPTERS.find(({ id }) => id === 'moths-at-dusk')!
  const lines = (romance: number, option: string) => {
    const fresh = newCastState()
    const cast = { ...fresh, morwen: { ...fresh.morwen, standing: 'ally' as const, romance } }
    return chapterScript(dusk, option, cast).lines.map(({ text }) => text).join(' ')
  }

  it('follows Chapter 6 in the elven forest, opened by a 14-day streak', () => {
    expect(CHAPTERS[CHAPTERS.indexOf(dusk) - 1].id).toBe('black-mint')
    expect(dusk.streakNeeded).toBe(14)
    expect(dusk.opening[0].scene).toBe('elven-forest')
  })

  it('asks Holt’s question on every path, and remembers the answer', () => {
    for (const option of dusk.choice!.options) {
      expect(lines(0, option.id)).toContain('What would you do, Captain?')
      expect(lines(0, option.id)).toContain('Two hundred and eighty-six')
      const story = chooseOption(newStoryState(), dusk.id, option.id)
      expect(story.choices[dusk.id]).toBe(option.id)
    }
  })

  it('moves the romance on only if it has already begun, and calls back to the first burned letter', () => {
    expect(lines(2, 'friends')).toContain('forgets to let go')
    expect(lines(1, 'friends')).not.toContain('forgets to let go')
    expect(lines(0, 'friends')).toContain('the way he did on the night after the Old Watch Fort')
  })
})

describe('Chapter 7, The Long Count', () => {
  const count = CHAPTERS.find(({ id }) => id === 'the-long-count')!

  it('comes after Moths at Dusk, against a rival that appears once the interlude is read', () => {
    expect(CHAPTERS[CHAPTERS.indexOf(count) - 1].id).toBe('moths-at-dusk')
    expect(count.opening[0].scene).toBe('bone-desert')
    expect(rivalsInPlay(['red-steppe', 'salt-road']).map(({ id }) => id)).not.toContain('ashen-caravan')
    expect(rivalsInPlay(['red-steppe', 'salt-road', 'moths-at-dusk']).map(({ id }) => id)).toContain('ashen-caravan')
  })

  it('reaches three hundred days and asks for the north gate on every path, setting up Chapter 8', () => {
    for (const option of count.choice!.options) {
      const text = chapterScript(count, option.id).lines.map(({ text: line }) => line).join(' ')
      expect(text).toContain('Two hundred and ninety-nine')
      expect(text).toContain('let me take the north gate myself')
      expect(text).toContain('lamp wicks')
    }
  })
})

describe('the Prologue', () => {
  const prologue = CHAPTERS.filter(({ act }) => act === 0)

  it('has a childhood chapter, drawn as a child, for every origin', () => {
    for (const origin of ORIGINS) {
      const childhood = prologue.filter((chapter) => chapter.origin === origin.id)
      expect(childhood, origin.id).toHaveLength(1)
      expect(childhood[0].heroAge).toBe('child')
      expect(chapterLabel(childhood[0])).toBe('Prologue 1')
    }
  })

  it('shows only the hero’s own origin, once one is chosen, and that choice is final', () => {
    expect(chaptersFor(newStoryState()).some(({ act }) => act === 0)).toBe(false)
    const thief = chooseOrigin(newStoryState(), 'thief')
    expect(chaptersFor(thief).filter(({ act }) => act === 0).map(({ id }) => id)).toEqual(['quick-hands'])
    expect(chooseOrigin(thief, 'noble').origin).toBe('thief')
    expect(sanitizeStoryState(JSON.parse(JSON.stringify(thief))).origin).toBe('thief')
    expect(sanitizeStoryState({ choices: {}, read: [], origin: 'dragon' }).origin).toBeNull()
    expect(originPhrase(ORIGINS.find(({ id }) => id === 'thief')!)).toBe('an orphan street thief')
    expect(originPhrase(ORIGINS.find(({ id }) => id === 'prodigy')!)).toBe('a poor magic prodigy')
  })

  it('opens the childhood chapter right away, and never holds back Chapter 1 for heroes who skipped it', () => {
    const noble = chooseOrigin(newStoryState(), 'noble')
    const childhood = prologue.find(({ origin }) => origin === 'noble')!
    expect(chapterStatus(childhood, newWarRecord(), noble)).toBe('new')
    const fortTaken = markBeaten(newWarRecord(), 'old-fort')
    expect(chapterStatus(firstChapter, fortTaken, noble)).toBe('new')
    expect(chapterStatus(firstChapter, fortTaken, newStoryState())).toBe('new')
  })

  it('stages every speaker on every path through each childhood', () => {
    for (const chapter of prologue) {
      for (const option of chapter.choice!.options) {
        const { lines } = chapterScript(chapter, option.id)
        lines.forEach((line, index) => {
          if (line.speaker !== 'narrator' && line.speaker !== 'wick') {
            expect(stagingAt(lines, index).cast, `${chapter.id}/${option.id} line ${index}`).toContain(line.speaker)
          }
        })
      }
    }
  })
})

describe('Chapter 8, The Open Gate', () => {
  const openGate = CHAPTERS.find(({ id }) => id === 'the-open-gate')!
  const afterInterlude = (answer: string) => castState(markRead(chooseOption(newStoryState(), 'moths-at-dusk', answer), 'moths-at-dusk'))
  const confession = (answer: string) =>
    chapterScript(openGate, undefined, afterInterlude(answer))
      .lines.filter((line) => line.speaker === 'holt' && line.text.startsWith('I asked you once'))
      .map((line) => line.text)

  it('has Holt quote back the answer you gave him in Moths at Dusk, and only that one', () => {
    expect(confession('anything')).toEqual([expect.stringContaining('You said anything')])
    expect(confession('the-law')).toEqual([expect.stringContaining('only what the law allows')])
    expect(confession('friends')).toEqual([expect.stringContaining('tell your friends')])
  })

  it('leaves Holt where your choice puts him', () => {
    const after = (choice: string) => castState(markRead(chooseOption(newStoryState(), openGate.id, choice), openGate.id)).holt.standing
    expect(after('forgive')).toBe('ally')
    expect(after('double')).toBe('ally')
    expect(after('send-away')).toBe('free')
    expect(after('chains')).toBe('prisoner')
  })
})

describe('moments in a scene, like a visual novel', () => {
  const fair = CHAPTERS.find(({ id }) => id === 'harvest-fair')!
  const morwenDate = fair.choice!.options.find(({ id }) => id === 'morwen')!

  it('stops at each moment until the hero answers, then plays the reply', () => {
    const waiting = playMoments(morwenDate.replies, {})
    expect(waiting.waitingAt).toBe(waiting.lines.length - 1)
    expect(waiting.lines.at(-1)?.ask?.id).toBe('morwen-where')
    const answered = playMoments(morwenDate.replies, { 'morwen-where': 'fortune' })
    expect(answered.lines.map((line) => line.text)).toContain('A rival! Oh, I like you. Lead on.')
    expect(answered.lines.at(-1)?.ask?.id).toBe('morwen-moths')
  })

  it('ends the date differently depending on how warmly it went', () => {
    const ending = (where: string, moths: string, dance: string) =>
      playMoments(morwenDate.replies, { 'morwen-where': where, 'morwen-moths': moths, 'morwen-dance': dance }).lines.at(-1)?.text
    expect(ending('fortune', 'brave', 'teach')).toContain('kisses you')
    expect(ending('food', 'little', 'watch')).toContain('Walk me back')
    expect(ending('follow', 'not-tonight', 'soldiers')).toContain('check on my moths')
  })

  it('offers a date with Tamsin always, and with Morwen or Brannoc only if they ride with you', () => {
    const offered = (cast: CastState) => fair.choice!.options.filter((option) => !option.when || meets(option.when, cast)).map(({ id }) => id)
    // Tamsin, the army's healer, is always there; the others only if they joined you.
    expect(offered(newCastState())).toEqual(['tamsin'])
    expect(offered({ ...newCastState(), brannoc: { ...newCastState().brannoc, standing: 'ally' } })).toEqual(['brannoc', 'tamsin'])
  })
})

describe('Chapter 9, Under the Town', () => {
  const underTown = CHAPTERS.find(({ id }) => id === 'under-the-town')!
  const afterGate = (choice: string) => castState(markRead(chooseOption(newStoryState(), 'the-open-gate', choice), 'the-open-gate'))
  const holtSays = (choice: string) => chapterScript(underTown, undefined, afterGate(choice)).lines.filter((line) => line.speaker === 'holt').map((line) => line.text)

  it('plays the rescue differently for each thing you did with Holt at the gate', () => {
    expect(holtSays('forgive').join(' ')).toContain('I know the way')
    expect(holtSays('double').join(' ')).toContain('They still think I’m his')
    expect(holtSays('send-away').join(' ')).toContain('I said I’d stay gone')
    expect(holtSays('chains')).toEqual([])
  })

  it('waits for the Lamplighters, who only take the field after Chapter 8', () => {
    expect(underTown.unlockedBy).toBe('lamplighters')
    expect(rivalsInPlay(['red-steppe', 'salt-road', 'moths-at-dusk']).map(({ id }) => id)).not.toContain('lamplighters')
    expect(rivalsInPlay(['the-open-gate']).map(({ id }) => id)).toContain('lamplighters')
  })
})

describe('Chapter 10, The Moth’s Name', () => {
  const reveal = CHAPTERS.find(({ id }) => id === 'the-moths-name')!
  const textAfter = (story: ReturnType<typeof newStoryState>) => chapterScript(reveal, undefined, castState(story)).lines.map((line) => line.text).join(' ')
  const afterReading = (chapterId: string, choice?: string) =>
    markRead(choice ? chooseOption(newStoryState(), chapterId, choice) : newStoryState(), chapterId)

  it('calls back the clue from the hero’s own childhood, whichever origin they chose', () => {
    expect(textAfter(afterReading('house-varn', 'honour'))).toContain('fine gloves')
    expect(textAfter(afterReading('quick-hands', 'run'))).toContain('little sparrow')
    expect(textAfter(afterReading('too-much-light', 'hide'))).toContain('a lantern lifted in a window')
    expect(textAfter(afterReading('bone-road-born', 'answer'))).toContain('Afraid of a light')
  })

  it('catches him the way the hero chose under the town', () => {
    expect(textAfter(afterReading('under-the-town', 'watch'))).toContain('like paper burning. And he went back up')
    expect(textAfter(afterReading('under-the-town', 'burn'))).toContain('right under one stall')
  })
})

describe('The Last Night', () => {
  const lastNight = CHAPTERS.find(({ id }) => id === 'the-last-night')!

  it('saves the last moment for whoever you took to the Harvest Fair', () => {
    const afterFair = (partner: string) => castState(markRead(chooseOption(newStoryState(), 'harvest-fair', partner), 'harvest-fair'))
    const offered = (cast: CastState) => lastNight.choice!.options.filter((option) => !option.when || meets(option.when, cast)).map(({ id }) => id)
    expect(offered(afterFair('tamsin'))).toEqual(['tamsin-love', 'tamsin-duck', 'tamsin-stay', 'alone'])
    expect(offered(afterFair('morwen'))).toEqual(['morwen-love', 'morwen-flowers', 'morwen-safe', 'alone'])
  })
})

describe('Chapter 11, The Lantern Citadel', () => {
  const citadel = CHAPTERS.find(({ id }) => id === 'the-lantern-citadel')!
  const lines = (story: ReturnType<typeof newStoryState>) => chapterScript(citadel, undefined, castState(story)).lines.map((line) => line.text).join(' ')

  it('takes whoever the hero brought to the Harvest Fair', () => {
    const afterFair = (partner: string) => markRead(chooseOption(newStoryState(), 'harvest-fair', partner), 'harvest-fair')
    expect(lines(afterFair('brannoc'))).toContain('Brannoc is gone')
    expect(lines(afterFair('brannoc'))).not.toContain('Tamsin is gone')
    expect(lines(afterFair('tamsin'))).toContain('Tamsin is gone')
  })

  it('gets the hero through the gate the way Holt’s story went', () => {
    const afterGate = (choice: string) => markRead(chooseOption(newStoryState(), 'the-open-gate', choice), 'the-open-gate')
    expect(lines(afterGate('forgive'))).toContain('I owe you one gate')
    expect(lines(afterGate('double'))).toContain('the last thing Holt ever counted for the Moth was a lie')
    expect(lines(afterGate('send-away'))).toContain('a rope drops from the wall')
    expect(lines(afterGate('chains'))).toContain('the hard way')
  })
})

describe('animated moments', () => {
  it('ends every answer to the Harvest Fair date on the last night with “I love you”, a close-up, and their own kiss', () => {
    const lastNight = CHAPTERS.find(({ id }) => id === 'the-last-night')!
    const flourishes = { morwen: 'moths', brannoc: 'coin', tamsin: 'stars' }
    const answers = ['morwen-love', 'morwen-flowers', 'morwen-safe', 'brannoc-love', 'brannoc-bet', 'brannoc-coin', 'tamsin-love', 'tamsin-duck', 'tamsin-stay']
    for (const id of answers) {
      const who = id.split('-')[0] as keyof typeof flourishes
      expect(lastNight.choice!.options.find((candidate) => candidate.id === id)!.replies.at(-1)?.flourish, id).toBe(flourishes[who])
    }
    for (const id of answers) {
      const option = lastNight.choice!.options.find((candidate) => candidate.id === id)!
      const confession = option.replies.find(({ speaker, shot }) => speaker === 'hero' && shot === 'close-up')
      expect(confession?.text, id).toContain('I love you')
      expect(option.replies.at(-1)?.shot, id).toBe('kiss')
      expect(option.develops, id).toContainEqual({ who: id.split('-')[0], romance: 3, bond: 1 })
    }
  })

  it('plays “I love you, Morwen” as a close-up that ends in a kiss, and the camera returns afterwards', () => {
    const lastNight = CHAPTERS.find(({ id }) => id === 'the-last-night')!
    const replies = lastNight.choice!.options.find(({ id }) => id === 'morwen-love')!.replies
    expect(replies.map(({ shot }) => shot)).toEqual(['close-up', 'close-up', 'kiss'])
    const lines = [...replies, ...lastNight.closing]
    expect(stagingAt(lines, 0).shot).toBe('close-up')
    expect(stagingAt(lines, 2).shot).toBe('kiss')
    expect(stagingAt(lines, 3).shot).toBeUndefined()
  })
})
