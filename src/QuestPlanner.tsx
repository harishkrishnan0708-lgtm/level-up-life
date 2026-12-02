import { useState, type FormEvent } from 'react'
import './QuestPlanner.css'
import type { Quest, QuestCategory } from './game'
import {
  MAX_CUSTOM_QUESTS,
  QUEST_NAME_MAX_LENGTH,
  QUEST_NOTE_MAX_LENGTH,
  REWARD_SIZES,
  WEEK,
  addCustomQuest,
  allQuests,
  editCustomQuest,
  removeCustomQuest,
  rewardSizeOf,
  questDays,
  setQuestNote,
  toggleQuestDay,
  validateQuestName,
  weekdayOf,
  type QuestPlan,
  type RewardSize,
  type Weekday,
} from './questPlan'

interface QuestPlannerProps {
  initialPlan: QuestPlan
  onSave: (plan: QuestPlan) => void
  onCancel: () => void
  /** Today's date, so the day notes open on today. */
  today: string
}

/** Sets which days each quest is on, and adds quests of the hero's own. */
function QuestPlanner({ initialPlan, onSave, onCancel, today }: QuestPlannerProps) {
  const [plan, setPlan] = useState(initialPlan)
  const [noteDay, setNoteDay] = useState<Weekday>(() => weekdayOf(today))
  const [name, setName] = useState('')
  const [category, setCategory] = useState<QuestCategory>('exercise')
  const [size, setSize] = useState<RewardSize>('medium')
  const [nameError, setNameError] = useState<string | null>(null)
  /** The quest of the hero's own being changed in the form, or null while the form adds a new one. */
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmingRemove, setConfirmingRemove] = useState<string | null>(null)
  const roomLeft = MAX_CUSTOM_QUESTS - plan.custom.length
  const noteDayName = WEEK.find(({ day }) => day === noteDay)?.name
  const questsOnNoteDay = allQuests(plan).filter((quest) => questDays(plan, quest.id).includes(noteDay))

  function resetForm() {
    setEditingId(null)
    setName('')
    setCategory('exercise')
    setSize('medium')
    setNameError(null)
  }

  function startEditing(quest: Quest) {
    setEditingId(quest.id)
    setName(quest.name)
    setCategory(quest.category)
    setSize(rewardSizeOf(quest))
    setNameError(null)
    setConfirmingRemove(null)
  }

  function addQuest(event: FormEvent) {
    event.preventDefault()
    const problem = validateQuestName(name)
    setNameError(problem)
    if (problem) {
      return
    }
    setPlan(editingId ? editCustomQuest(plan, editingId, { name, category, size }) : addCustomQuest(plan, { name, category, size }))
    resetForm()
  }

  return (
    <div className="planner">
      <header className="planner-header">
        <p className="planner-kicker">Your week</p>
        <h1>Plan your quests</h1>
        <p className="planner-hint">
          Tap a day to turn a quest on or off. Each day shows only its own quests, and a day with none is a rest day that never breaks your
          streak.
        </p>
      </header>

      <section className="planner-card" aria-label="Which days each quest is on">
        <div className="week-grid" role="grid">
          <div className="week-row week-head" role="row">
            <span className="week-quest" role="columnheader">
              Quest
            </span>
            {WEEK.map(({ day, letter, name: dayName }) => (
              <span key={day} className="week-day-label" role="columnheader" aria-label={dayName}>
                {letter}
              </span>
            ))}
          </div>
          {allQuests(plan).map((quest) => (
            <div key={quest.id} className="week-row" role="row">
              <span className="week-quest" role="rowheader">
                {quest.name}
              </span>
              {WEEK.map(({ day, name: dayName }) => {
                const on = questDays(plan, quest.id).includes(day)
                return (
                  <button
                    key={day}
                    type="button"
                    role="gridcell"
                    className={`week-cell${on ? ' on' : ''}`}
                    aria-pressed={on}
                    aria-label={`${quest.name} on ${dayName}`}
                    onClick={() => setPlan(toggleQuestDay(plan, quest.id, day))}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </section>

      <section className="planner-card" aria-labelledby="day-notes-heading">
        <h2 id="day-notes-heading">Notes for each day</h2>
        <p className="planner-hint">Say what a quest means that day, like “Chest day” for Monday’s lift. It shows on the quest that day.</p>
        <div className="note-days" role="tablist" aria-label="Day to write notes for">
          {WEEK.map(({ day, letter, name: dayName }) => {
            const hasNotes = allQuests(plan).some((quest) => plan.notes[quest.id]?.[day])
            return (
              <button
                key={day}
                type="button"
                role="tab"
                className={`note-day${noteDay === day ? ' chosen' : ''}${hasNotes ? ' has-notes' : ''}`}
                aria-selected={noteDay === day}
                aria-label={hasNotes ? `${dayName}, has notes` : dayName}
                onClick={() => setNoteDay(day)}
              >
                {letter}
              </button>
            )
          })}
        </div>
        {questsOnNoteDay.length === 0 ? (
          <p className="planner-hint">{noteDayName} is a rest day. Turn a quest on for it above to add a note.</p>
        ) : (
          <div className="note-fields" role="tabpanel" aria-label={`Notes for ${noteDayName}`}>
            {questsOnNoteDay.map((quest) => (
              <label key={quest.id} className="note-field">
                <span>{quest.name}</span>
                <input
                  className="text-input"
                  value={plan.notes[quest.id]?.[noteDay] ?? ''}
                  maxLength={QUEST_NOTE_MAX_LENGTH}
                  placeholder={`Note for ${noteDayName}`}
                  onChange={(event) => setPlan(setQuestNote(plan, quest.id, noteDay, event.target.value))}
                />
              </label>
            ))}
          </div>
        )}
      </section>

      <section className="planner-card">
        {plan.custom.length > 0 && (
          <>
            <h2>Your quests</h2>
            <ul className="own-quests">
              {plan.custom.map((quest) => (
                <li key={quest.id} className={editingId === quest.id ? 'editing' : undefined}>
                  <span className="own-quest-text">
                    <strong>{quest.name}</strong>
                    <span>
                      {quest.category === 'exercise' ? 'Body' : 'Restoration'} · {REWARD_SIZES[rewardSizeOf(quest)].label} reward
                    </span>
                  </span>
                  {confirmingRemove === quest.id ? (
                    <span className="own-quest-confirm">
                      <span>Remove “{quest.name}” from every day of your week?</span>
                      <button
                        type="button"
                        className="button-primary"
                        onClick={() => {
                          setPlan(removeCustomQuest(plan, quest.id))
                          setConfirmingRemove(null)
                          if (editingId === quest.id) {
                            resetForm()
                          }
                        }}
                      >
                        Remove
                      </button>
                      <button type="button" className="button-secondary small" onClick={() => setConfirmingRemove(null)}>
                        Keep it
                      </button>
                    </span>
                  ) : (
                    <span className="own-quest-actions">
                      <button type="button" className="button-secondary small" onClick={() => startEditing(quest)}>
                        Edit
                      </button>
                      <button type="button" className="button-secondary small" onClick={() => setConfirmingRemove(quest.id)}>
                        Remove
                      </button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
        <h2>{editingId ? 'Change your quest' : 'Add a quest of your own'}</h2>
        {roomLeft > 0 || editingId ? (
          <form className="quest-form" onSubmit={addQuest} noValidate>
            <label htmlFor="quest-name">What will you do?</label>
            <input
              id="quest-name"
              className="text-input"
              value={name}
              maxLength={QUEST_NAME_MAX_LENGTH}
              placeholder="Stretch for 10 minutes"
              aria-invalid={nameError !== null}
              aria-describedby={nameError ? 'quest-name-error' : undefined}
              onChange={(event) => {
                setName(event.target.value)
                setNameError(null)
              }}
            />
            {nameError && (
              <p id="quest-name-error" className="field-error">
                {nameError}
              </p>
            )}
            <fieldset>
              <legend>Kind</legend>
              <div className="plan-choices">
                {(
                  [
                    ['exercise', 'Body'],
                    ['healthy', 'Restoration'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={`plan-choice${category === value ? ' chosen' : ''}`}
                    aria-pressed={category === value}
                    onClick={() => setCategory(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Reward</legend>
              <div className="plan-choices">
                {(Object.keys(REWARD_SIZES) as RewardSize[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={`plan-choice${size === key ? ' chosen' : ''}`}
                    aria-pressed={size === key}
                    onClick={() => setSize(key)}
                  >
                    {REWARD_SIZES[key].label} · {REWARD_SIZES[key].xp} XP
                  </button>
                ))}
              </div>
            </fieldset>
            {editingId ? (
              <div className="plan-choices">
                <button type="submit" className="button-primary">
                  Save changes
                </button>
                <button type="button" className="button-secondary" onClick={resetForm}>
                  Cancel changes
                </button>
              </div>
            ) : (
              <button type="submit" className="button-secondary">
                + Add quest ({roomLeft} left)
              </button>
            )}
          </form>
        ) : (
          <p className="planner-hint">You’ve added {MAX_CUSTOM_QUESTS} quests of your own, the most a hero can carry.</p>
        )}
      </section>

      <div className="planner-actions">
        <button type="button" className="button-primary" onClick={() => onSave({ ...plan, scheduled: true })}>
          Save my week
        </button>
        <button type="button" className="button-secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}

export default QuestPlanner
