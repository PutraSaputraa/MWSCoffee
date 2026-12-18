import { useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'

export default function CopyButton({ value, label }) {
  const [feedback, setFeedback] = useState('')
  const timer = useRef(null)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(String(value))
      setFeedback('Tersalin')
    } catch {
      setFeedback('Coba salin manual')
    }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setFeedback(''), 2000)
  }

  return (
    <button type="button" className="button button-outline button-small copy-button" aria-label={feedback ? `${feedback}. ${label}` : label} onClick={copy}>
      {feedback === 'Tersalin' ? <Check size={15} /> : <Copy size={15} />}
      <span aria-live="polite">{feedback || 'Salin'}</span>
    </button>
  )
}
