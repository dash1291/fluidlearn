'use client'

import { useEffect } from 'react'
import type { ExerciseComponentProps } from '@fluid/ui'
import { verdictData } from '../../../../lang-app/practice/verdict'
import { usePublishVerdict } from '../../../../lang-app/tools/components/practiceVerdicts'

export function PracticeVerdict({ input, result }: ExerciseComponentProps<unknown, unknown>) {
  const publish = usePublishVerdict()
  const v = verdictData(input, result)
  const id = v.recorded === true ? v.cardToolCallId : undefined
  const correct = v.correct
  const correctForm = v.correctForm ?? ''
  const correction = v.correction

  useEffect(() => {
    if (id && typeof correct === 'boolean') publish(id, { correct, correctForm, correction })
  }, [id, correct, correctForm, correction, publish])

  return null
}
