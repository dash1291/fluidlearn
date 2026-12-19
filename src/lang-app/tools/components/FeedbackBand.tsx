import { Check, X } from 'lucide-react'

export function cardClass(submitted: boolean, extra?: string): string {
  return `exercise-card${submitted ? '' : ' exercise-card-active'}${extra ? ` ${extra}` : ''}`
}

export function FeedbackBand({ correct, answer }: { correct: boolean; answer?: string }) {
  return (
    <div className={`feedback-band ${correct ? 'feedback-correct' : 'feedback-wrong'}`} role="status">
      {correct ? <Check size={18} aria-hidden="true" /> : <X size={18} aria-hidden="true" />}
      <span className="feedback-word">{correct ? 'Correct' : 'Not quite'}</span>
      {!correct && answer && <span className="feedback-answer">Answer: {answer}</span>}
    </div>
  )
}
