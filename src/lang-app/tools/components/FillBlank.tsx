'use client'

import { useState } from 'react'
import type { ExerciseComponentProps } from '@fluid/ui'
import { isSkipped } from '@fluid/ui'
import { useCardVerdict } from './practiceVerdicts'
import { cardClass, FeedbackBand } from './FeedbackBand'
import { shouldSubmitOnKey } from './shouldSubmitOnKey'

interface FillBlankInput {
  sentence_template: string
  correct_answer: string
  translation?: string
}

interface FillBlankResult {
  answer: string
  toolCallId?: string
}

function marked(isCorrect: boolean | undefined): string | undefined {
  if (isCorrect === true) return 'blank-correct'
  if (isCorrect === false) return 'blank-wrong'
  return undefined
}

export function FillBlank({ input, submitted, result, toolCallId, onSubmit }: ExerciseComponentProps<FillBlankInput, FillBlankResult>) {
  const verdict = useCardVerdict(toolCallId)
  const [answer, setAnswer] = useState(result?.answer ?? '')
  const parts = input.sentence_template.split('___')

  const handleSubmit = () => {
    if (!answer.trim()) return
    onSubmit({ answer: answer.trim(), toolCallId })
  }

  const skipped = isSkipped(result)
  const isCorrect = verdict?.correct

  return (
    <>
    <div className={cardClass(submitted)}>
      <div className="exercise-card-header">
        <span className="exercise-label">Fill in the Blank</span>
      </div>
      <div className="fill-sentence">
        <span>{parts[0]}</span>
        {submitted ? (
          skipped
            ? <span className="blank-skipped">___</span>
            : <span className={marked(isCorrect) ?? 'blank-submitted'}>{result?.answer ?? answer}</span>
        ) : (
          <input
            className="blank-input"
            value={answer}
            onChange={e => setAnswer(e.target.value)}
            onKeyDown={e => shouldSubmitOnKey(e) && handleSubmit()}
            autoFocus
            autoComplete="off"
            spellCheck={false}
          />
        )}
        <span>{parts[1]}</span>
      </div>
      {input.translation && <p className="translation-hint">{input.translation}</p>}
      {!submitted && (
        <button className="btn-primary" onClick={handleSubmit} disabled={!answer.trim()}>Submit</button>
      )}
    </div>
    {submitted && !skipped && verdict && <FeedbackBand correct={verdict.correct} answer={verdict.correctForm} />}
    </>
  )
}
