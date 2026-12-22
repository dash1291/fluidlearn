'use client'

import { useState } from 'react'
import type { ExerciseComponentProps } from '@fluid/ui'
import { isSkipped } from '@fluid/ui'
import { useCardVerdict } from './practiceVerdicts'
import { cardClass, FeedbackBand } from './FeedbackBand'
import { shouldSubmitOnKey } from './shouldSubmitOnKey'

interface TranslationInput {
  prompt: string
  direction: 'to_target' | 'to_native'
  correct_answer: string
  acceptable_answers?: string[]
}

interface TranslationResult {
  answer: string
  toolCallId?: string
}

export function TranslationChallenge({ input, submitted, result, toolCallId, onSubmit }: ExerciseComponentProps<TranslationInput, TranslationResult>) {
  const verdict = useCardVerdict(toolCallId)
  const [answer, setAnswer] = useState(result?.answer ?? '')
  const skipped = isSkipped(result)

  const handleSubmit = () => {
    if (!answer.trim()) return
    onSubmit({ answer: answer.trim(), toolCallId })
  }

  return (
    <>
    <div className={cardClass(submitted)}>
      <div className="exercise-card-header">
        <span className="exercise-label">Translation</span>
        <span className="direction-label">
          {input.direction === 'to_target' ? 'Translate to target language' : 'Translate to English'}
        </span>
      </div>
      <p className={input.direction === 'to_native' ? 'prompt-text' : 'prompt-text prompt-gloss'}>{input.prompt}</p>
      {!submitted ? (
        <textarea
          className="translation-input"
          value={answer}
          onChange={e => setAnswer(e.target.value)}
          onKeyDown={e => {
            if (!shouldSubmitOnKey(e)) return
            e.preventDefault()
            handleSubmit()
          }}
          placeholder="Type your translation..."
          rows={2}
          autoFocus
        />
      ) : skipped ? (
        <div className="translation-result result-skipped">—</div>
      ) : (
        <div className={`translation-result ${verdict ? (verdict.correct ? 'result-correct' : 'result-wrong') : 'result-submitted'}`}>
          {result?.answer ?? answer}
        </div>
      )}
      {!submitted && (
        <button className="btn-primary" onClick={handleSubmit} disabled={!answer.trim()}>
          Submit
        </button>
      )}
    </div>
    {submitted && !skipped && verdict && <FeedbackBand correct={verdict.correct} answer={verdict.correctForm} />}
    </>
  )
}
