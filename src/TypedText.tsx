import { useEffect, useState } from 'react'
import './TypedText.css'
import { playSound } from './sounds'

/** Reveals text a few letters at a time, like someone speaking. Tap to show it all at once. */
/** `quiet` drops the blips, e.g. while music plays under a big moment. */
function TypedText({ text, onDone, quiet = false }: { text: string; onDone: () => void; quiet?: boolean }) {
  const [shown, setShown] = useState(() => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? text.length : 0))

  useEffect(() => {
    if (shown >= text.length) {
      onDone()
      return
    }
    // A soft blip every few letters, like an old game's dialogue box.
    if (shown % 6 === 0 && !quiet) {
      playSound('blip')
    }
    const timer = window.setTimeout(() => setShown((count) => Math.min(text.length, count + 2)), 30)
    return () => window.clearTimeout(timer)
  }, [shown, text, onDone, quiet])

  return (
    <button type="button" className="typed-text" onClick={() => setShown(text.length)}>
      <span aria-hidden="true">{text.slice(0, shown)}</span>
      <span className="visually-hidden">{text}</span>
    </button>
  )
}

export default TypedText
