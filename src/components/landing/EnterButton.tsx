import { useState } from 'react'

/**
 * The one button. Reaching for it feeds a slip of paper out from underneath;
 * pressing it pushes the button in and the slip says what is happening.
 */
export function EnterButton({ onEnter }: { onEnter: () => void }) {
  const [pressed, setPressed] = useState(false)

  return (
    <div className="cta" data-pressed={pressed || undefined}>
      <button
        type="button"
        className="cta-btn"
        onClick={() => {
          setPressed(true)
          setTimeout(() => setPressed(false), 2600)
          onEnter()
        }}
      >
        See my work
      </button>
      <span className="cta-slip" aria-hidden>
        <span>{pressed ? 'Going in' : '3 projects you can use'}</span>
      </span>
    </div>
  )
}
