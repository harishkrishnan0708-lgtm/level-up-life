import { useState } from 'react'
import './Story.css'
import type { Hero } from './hero'
import { PRACTICE_RIVAL } from './raids'
import { ORIGINS, chapterStatus, chaptersFor, originById, originPhrase, unlockHint, type Chapter, type OriginId } from './story'
import StoryReader from './StoryReader'
import { bestStreakSoFar } from './streak'

const ROMAN_ACTS = ['', 'I', 'II', 'III']

function actLabel(chapter: Chapter): string {
  if (chapter.act === 0) {
    return 'Prologue'
  }
  return chapter.interlude ? `Act ${chapter.act} · an interlude` : `Act ${chapter.act}`
}

const STATUS_LABELS = { new: 'New', read: 'Read', unwritten: 'Being written', locked: 'Locked' } as const


interface ChronicleProps {
  hero: Hero
  onChoose: (chapterId: string, optionId: string) => void
  onFinish: (chapterId: string) => void
  onRetakeFort: () => void
  onChooseOrigin: (origin: OriginId) => void
  /** Before the War opens: only the Prologue, since the rest of the story starts with the first siege. */
  prologueOnly?: boolean
}

/** The story: chapters unlocked by beating rivals, read as a visual novel. */
function Chronicle({ hero, onChoose, onFinish, onRetakeFort, onChooseOrigin, prologueOnly = false }: ChronicleProps) {
  const [reading, setReading] = useState<Chapter | null>(null)
  const [pickingOrigin, setPickingOrigin] = useState(false)
  const chapters = chaptersFor(hero.story).filter((chapter) => !prologueOnly || chapter.act === 0)
  const origin = originById(hero.story.origin)
  // Show the chapters opened so far and the next locked one, so the story's shape stays a surprise.
  const bestStreak = bestStreakSoFar(hero.streak, hero.game, hero.plan)
  const statuses = chapters.map((chapter) => chapterStatus(chapter, hero.war, hero.story, bestStreak))
  // Show the Prologue, and the main story up to its next locked chapter, so the story's shape stays a surprise.
  const firstLocked = statuses.findIndex((status, index) => status === 'locked' && chapters[index].act !== 0)
  const shown = chapters.filter((_chapter, index) => firstLocked === -1 || index <= firstLocked)

  return (
    <section className="chronicle" aria-labelledby="chronicle-title">
      <h3 id="chronicle-title">The Chronicle</h3>
      <p className="chronicle-hint">
        {origin ? `You were ${originPhrase(origin)}. ` : ''}
        {prologueOnly ? 'Your story begins before the war. Keep up your habits to grow up through it.' : 'Every lord you defeat opens a new chapter of the story.'}
      </p>
      {!origin && (
        <div className="origin-start">
          {pickingOrigin ? (
            <>
              <p className="origin-question">Who were you, before the war? This can’t be changed later.</p>
              <ul className="origin-list">
                {ORIGINS.map((choice) => (
                  <li key={choice.id}>
                    <button type="button" className="origin-choice" onClick={() => onChooseOrigin(choice.id)}>
                      <strong>{choice.name}</strong>
                      <span>{choice.blurb}</span>
                      <span className="origin-college">Goes on to the {choice.college}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className="button-secondary small" onClick={() => setPickingOrigin(false)}>
                Not yet
              </button>
            </>
          ) : (
            <button type="button" className="button-primary full" onClick={() => setPickingOrigin(true)}>
              Begin the Prologue: choose who you were
            </button>
          )}
        </div>
      )}
      <ol className="chapter-list">
        {shown.map((chapter) => {
          const status = statuses[chapters.indexOf(chapter)]
          const readable = status === 'new' || status === 'read'
          return (
            <li key={chapter.id} className={`chapter chapter-${status}`}>
              <button type="button" className="chapter-button" disabled={!readable} onClick={() => setReading(chapter)}>
                <span className="chapter-number">{chapter.interlude ? '✦' : chapter.act === 0 ? 'P' : chapter.number}</span>
                <span className="chapter-text">
                  <span className="chapter-title">{status === 'locked' ? '???' : chapter.title}</span>
                  <span className="chapter-unlock">{status === 'locked' ? `${unlockHint(chapter, hero.war, hero.story, bestStreak)} to unlock` : actLabel(chapter)}</span>
                </span>
                <span className={`chapter-status status-${status}`}>{STATUS_LABELS[status]}</span>
              </button>
              {status === 'locked' && chapter.unlockedBy === PRACTICE_RIVAL.id && !hero.war.activeSiege && (
                <button type="button" className="button-secondary small chapter-retake" onClick={onRetakeFort}>
                  Retake the Old Watch Fort · doesn’t use today’s raid
                </button>
              )}
            </li>
          )
        })}
      </ol>
      {!prologueOnly && firstLocked === -1 && statuses.every((status) => status === 'read') && (
        <p className="chronicle-hint">That’s everything so far in Act {ROMAN_ACTS[chapters.at(-1)!.act]}. The next chapter is still being written.</p>
      )}
      {reading && (
        <StoryReader
          key={reading.id}
          chapter={reading}
          hero={hero}
          onChoose={(optionId) => onChoose(reading.id, optionId)}
          onFinish={() => onFinish(reading.id)}
          onClose={() => setReading(null)}
        />
      )}
    </section>
  )
}

export default Chronicle
