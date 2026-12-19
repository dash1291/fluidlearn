'use client'

import { useState } from 'react'
import type { ExerciseComponentProps } from '@fluid/ui'
import { isSkipped } from '@fluid/ui'
import { optionClass } from './optionClass'
import { useCardVerdict } from './practiceVerdicts'
import { cardClass, FeedbackBand } from './FeedbackBand'

interface MultipleChoiceInput {
  question: string
  options: string[]
  correct_index: number
  explanation?: string
}

interface MultipleChoiceResult {
  selected_index: number
  selected?: string
  toolCallId?: string
}

export function MultipleChoice({
  input,
  submitted,
  toolCallId,
  result,
  onSubmit,
}: ExerciseComponentProps<MultipleChoiceInput, MultipleChoiceResult>) {
  const verdict = useCardVerdict(toolCallId)
  const [selected, setSelected] = useState<number | null>(result?.selected_index ?? null)

  const handleSelect = (idx: number) => {
    if (submitted) return
    setSelected(idx)
    onSubmit({ selected_index: idx, selected: input.options[idx], toolCallId })
  }

  const getOptionClass = (idx: number) =>
    optionClass(idx, { submitted, skipped: isSkipped(result), selected, correctIndex: input.correct_index, tutorCorrect: verdict?.correct })

  return (
    <>
    <div className={cardClass(submitted)}>
      <div className="exercise-card-header">
        <span className="exercise-label">Multiple Choice</span>
      </div>
      <p className="question-text">{input.question}</p>
      <div className="options-list">
        {input.options.map((opt, idx) => (
          <button key={idx} className={getOptionClass(idx)} onClick={() => handleSelect(idx)} disabled={submitted}>
            <span className="option-letter">{String.fromCharCode(65 + idx)}</span>
            <span>{opt}</span>
          </button>
        ))}
      </div>
    </div>
    {submitted && !isSkipped(result) && verdict && (
      <FeedbackBand correct={verdict.correct} answer={verdict.correctForm || input.options[input.correct_index]} />
    )}
    </>
  )
}
