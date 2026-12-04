import { useCallback, useMemo, useState } from 'react'
import type { Hero } from './hero'
import { SPEAKER_NAMES, meets } from './cast'
import { CHAPTERS, castState, chapterLabel, chapterScript, markRead, playMoments, stagingAt, unlockHint, type Chapter, type StoryOption } from './story'
import { bestStreakSoFar } from './streak'
import StoryStage from './StoryStage'
import TypedText from './TypedText'

const ROMAN = ['', 'I', 'II', 'III']

interface StoryReaderProps {
  chapter: Chapter
  hero: Hero
  onChoose: (optionId: string) => void
  onFinish: () => void
  onClose: () => void
}

/** Plays a chapter of the Chronicle as a visual novel: one line at a time, a choice partway, and the ending. */
function StoryReader({ chapter, hero, onChoose, onFinish, onClose }: StoryReaderProps) {
  const choiceId = hero.story.choices[chapter.id]
  // The cast as it stood when this chapter began, so a re-read looks the way it first did.
  const cast = useMemo(() => castState(hero.story, chapter.id), [hero.story, chapter.id])
  const script = useMemo(() => chapterScript(chapter, choiceId, cast), [chapter, choiceId, cast])
  const { choiceAt } = script
  // What the hero has said at each moment so far on this read; picked fresh every time, like a visual novel.
  const [picks, setPicks] = useState<Record<string, string>>({})
  const { lines, waitingAt } = useMemo(() => playMoments(script.lines, picks), [script.lines, picks])
  const [index, setIndex] = useState(0)
  const [typed, setTyped] = useState(false)
  const markTyped = useCallback(() => setTyped(true), [])
  // A choice that changes the game itself waits here for the player to confirm it.
  const [confirming, setConfirming] = useState<StoryOption | null>(null)

  const choicePending = choiceAt !== null && !choiceId
  const choosing = choicePending && index >= lines.length
  const finished = !choosing && index >= lines.length
  const line = lines[Math.min(index, lines.length - 1)]
  const asking = waitingAt === index && line.ask ? line.ask : null

  function next() {
    if (index + 1 >= lines.length && !choicePending && waitingAt === null) {
      onFinish()
    }
    setTyped(false)
    setIndex(index + 1)
  }

  function answer(momentId: string, answerId: string) {
    setPicks({ ...picks, [momentId]: answerId })
    setTyped(false)
    setIndex(index + 1)
  }

  const speakerName = line.speaker === 'hero' ? hero.name : line.speaker === 'narrator' ? null : SPEAKER_NAMES[line.speaker]
  const chosen = chapter.choice?.options.find(({ id }) => id === choiceId)
  const nextChapter = CHAPTERS[CHAPTERS.indexOf(chapter) + 1]

  return (
    <div className="story-reader" role="dialog" aria-modal="true" aria-labelledby="story-title">
      <header className="story-header">
        <div>
          <p className="story-act">
            {chapter.act === 0 ? chapterLabel(chapter) : `Act ${ROMAN[chapter.act]} · ${chapterLabel(chapter)}`}
          </p>
          <h2 id="story-title">{chapter.title}</h2>
        </div>
        <button type="button" className="story-close" aria-label="Close the Chronicle" onClick={onClose}>
          ✕
        </button>
      </header>

      {finished ? (
        <section className="story-end">
          <p className="story-act">{nextChapter ? `End of ${chapter.interlude ? 'the interlude' : chapterLabel(chapter)}` : 'The end of the Chronicle'}</p>
          <h3>{chapter.title}</h3>
          {chosen && <p className="story-chose">You chose: {chosen.label.toLowerCase()}.</p>}
          {nextChapter && (
            <p className="story-hint">
              {unlockHint(nextChapter, hero.war, markRead(hero.story, chapter.id), bestStreakSoFar(hero.streak, hero.game, hero.plan))} to open{' '}
              {nextChapter.interlude ? `“${nextChapter.title}”` : chapterLabel(nextChapter)}.
            </p>
          )}
          <button type="button" className="button-primary" onClick={onClose}>
            Back to the Chronicle
          </button>
        </section>
      ) : (
        <>
          <div className="story-letterbox">
            <StoryStage
              staging={stagingAt(lines, Math.min(index, lines.length - 1))}
              speaker={choosing ? null : line.speaker}
              hero={hero}
              cast={cast}
              typing={!choosing && !typed}
              heroAge={chapter.heroAge}
            />
          </div>
          <section className={`story-box${line.speaker === 'narrator' && !choosing ? ' story-narration' : ''}`} aria-live="polite">
            {choosing && confirming?.warning ? (
              <>
                <p className="story-prompt">{confirming.label}?</p>
                <p className="story-warning">{confirming.warning}</p>
                <div className="story-options">
                  <button type="button" className="button-primary" onClick={() => onChoose(confirming.id)}>
                    Yes, I’m sure
                  </button>
                  <button type="button" className="button-secondary" onClick={() => setConfirming(null)}>
                    Go back
                  </button>
                </div>
              </>
            ) : choosing && chapter.choice ? (
              <>
                <p className="story-prompt">{chapter.choice.prompt}</p>
                <div className="story-options">
                  {chapter.choice.options.filter((option) => !option.when || meets(option.when, cast)).map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      className="button-secondary"
                      onClick={() => (option.warning ? setConfirming(option) : onChoose(option.id))}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <p className="story-hint">Choose carefully. You can’t take it back.</p>
              </>
            ) : (
              <>
                {speakerName && <p className="story-speaker">{speakerName}</p>}
                <TypedText key={index} text={line.text.replaceAll('{hero}', hero.name)} onDone={markTyped} quiet={Boolean(line.shot)} />
                {asking ? (
                  // What you say back, picked like a visual novel once the line has finished.
                  typed && (
                    <div className="story-answers">
                      {asking.answers.map((option) => (
                        <button key={option.id} type="button" className="story-answer" onClick={() => answer(asking.id, option.id)}>
                          {option.label}
                        </button>
                      ))}
                    </div>
                  )
                ) : (
                  <button type="button" className="button-secondary small story-next" onClick={next} disabled={!typed}>
                    {index + 1 < lines.length || choicePending ? 'Next ▸' : 'Finish ▸'}
                  </button>
                )}
              </>
            )}
          </section>
        </>
      )}
    </div>
  )
}

export default StoryReader
