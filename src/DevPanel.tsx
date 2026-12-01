import { useState } from 'react'
import { levelProgress, xpNeededForLevel, type GameState } from './game'

/** The total XP a hero needs to have just reached `level`. */
function xpForLevel(level: number): number {
  let total = 0
  for (let reached = 1; reached < level; reached++) {
    total += xpNeededForLevel(reached)
  }
  return total
}

interface DevPanelProps {
  game: GameState
  onChange: (game: GameState) => void
}

/** Developer mode's shortcuts: raise the hero's level or coins to try anything without earning it first. */
function DevPanel({ game, onChange }: DevPanelProps) {
  const [open, setOpen] = useState(false)
  const { level } = levelProgress(game.totalXp)
  const toLevel = (target: number) => onChange({ ...game, totalXp: Math.max(game.totalXp, xpForLevel(target)) })
  return (
    <aside className={`dev-panel${open ? ' open' : ''}`} aria-label="Developer mode">
      <button type="button" className="dev-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        Dev
      </button>
      {open && (
        <div className="dev-actions">
          <p>
            Developer mode: every chapter is open and you can march any time. Level {level}, {game.coins} coins.
          </p>
          <button type="button" onClick={() => toLevel(level + 1)}>
            +1 level
          </button>
          <button type="button" onClick={() => toLevel(10)} disabled={level >= 10}>
            Level 10
          </button>
          <button type="button" onClick={() => onChange({ ...game, coins: game.coins + 500 })}>
            +500 coins
          </button>
        </div>
      )}
    </aside>
  )
}

export default DevPanel
