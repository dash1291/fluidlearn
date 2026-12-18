export const PRACTICE_RECORD_TOOL = 'record_practice_result'

export interface PracticeVerdictData {
  recorded?: boolean
  correct?: boolean
  correctForm?: string
  correction?: string
  missNote?: string
  itemId?: string
  cardToolCallId?: string
  causeItemId?: string | null
  causeLabel?: string
  answered?: number
  size?: number
}

// Live, the record tool sends args and details merged as the item's input.
// After reload the input is the saved call args and the result is the saved details.
export function verdictData(input: unknown, result: unknown): PracticeVerdictData {
  const details =
    result && typeof result === 'object' && 'recorded' in result ? (result as PracticeVerdictData) : {}
  return { ...(input as PracticeVerdictData), ...details }
}
