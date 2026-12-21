'use client'

import { useState } from 'react'
import type { ExerciseComponentProps } from '@fluid/ui'
import { isSkipped } from '@fluid/ui'
import { useCardVerdict } from './practiceVerdicts'
import { cardClass, FeedbackBand } from './FeedbackBand'

interface ArrangeInput {
  words: string[]
  correct_order: string[]
  translation?: string
}

type ArrangeResult = { order: string[]; toolCallId?: string }

function chipClass(submitted: boolean, isCorrect: boolean | undefined): string {
  if (submitted && isCorrect === true) return 'word-chip-correct'
  if (submitted && isCorrect === false) return 'word-chip-wrong'
  return 'word-chip-placed word-chip-disabled'
}

export function SentenceArrange({ input, submitted, result, toolCallId, onSubmit }: ExerciseComponentProps<ArrangeInput, ArrangeResult>) {
  const verdict = useCardVerdict(toolCallId)
  const [available, setAvailable] = useState(() => [...input.words])
  const [arranged, setArranged] = useState<string[]>([])

  const addWord = (word: string, idx: number) => {
    if (submitted) return
    setAvailable(prev => prev.filter((_, i) => i !== idx))
    setArranged(prev => [...prev, word])
  }

  const removeWord = (word: string, idx: number) => {
    if (submitted) return
    setArranged(prev => prev.filter((_, i) => i !== idx))
    setAvailable(prev => [...prev, word])
  }

  const handleSubmit = () => {
    onSubmit({ order: arranged, toolCallId })
  }

  const skipped = isSkipped(result)
  const isCorrect = verdict?.correct
  const displayWords = submitted ? (skipped ? [] : (result?.order ?? arranged)) : arranged

  return (
    <>
    <div className={cardClass(submitted)}>
      <div className="exercise-card-header">
        <span className="exercise-label">Arrange</span>
      </div>
      {input.translation && <p className="translation-hint">{input.translation}</p>}
      <div className="arrange-drop-zone">
        {displayWords.length === 0 && !submitted && (
          <span className="arrange-placeholder">Tap words below to build the sentence</span>
        )}
        {displayWords.length === 0 && submitted && skipped && (
          <span className="arrange-placeholder" style={{ opacity: 'var(--faded)' }}>—</span>
        )}
        {displayWords.map((word, idx) => (
          <button
            key={`${word}-${idx}`}
            className={chipClass(submitted, isCorrect)}
            onClick={() => removeWord(word, idx)}
            disabled={submitted}
          >
            {word}
          </button>
        ))}
      </div>
      {!submitted && (
        <div className="arrange-available">
          {available.map((word, idx) => (
            <button key={`${word}-${idx}`} className="word-chip-available" onClick={() => addWord(word, idx)}>
              {word}
            </button>
          ))}
        </div>
      )}
      {!submitted && (
        <button className="btn-primary" onClick={handleSubmit} disabled={arranged.length === 0}>Submit</button>
      )}
    </div>
    {submitted && !skipped && verdict && <FeedbackBand correct={verdict.correct} answer={verdict.correctForm} />}
    </>
  )
}
