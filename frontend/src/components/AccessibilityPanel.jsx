import { usePrefs } from '../prefs'

// Theme + text size. Used in the top bar pop-up and on the Settings page.
export default function AccessibilityPanel() {
  const { prefs, update } = usePrefs()
  const themes = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'contrast', label: 'High contrast' }
  ]

  return (
    <div className="a11y-panel">
      <fieldset>
        <legend>Theme</legend>
        <div className="segmented">
          {themes.map((t) => (
            <button key={t.value} type="button" aria-pressed={prefs.theme === t.value}
              className={prefs.theme === t.value ? 'active' : ''} onClick={() => update({ theme: t.value })}>
              {t.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Text size</legend>
        <div className="text-size">
          <button type="button" className="btn btn-light" onClick={() => update({ textScale: prefs.textScale - 10 })}
            aria-label="Smaller text" disabled={prefs.textScale <= 80}>A−</button>
          <output aria-live="polite">{prefs.textScale}%</output>
          <button type="button" className="btn btn-light" onClick={() => update({ textScale: prefs.textScale + 10 })}
            aria-label="Larger text" disabled={prefs.textScale >= 160}>A+</button>
          <button type="button" className="btn btn-link" onClick={() => update({ textScale: 100 })}>Reset</button>
        </div>
      </fieldset>
    </div>
  )
}
