import { describe, expect, it } from 'vitest'
import { optionClass } from './optionClass'

const classes = (selected: number, correctIndex: number, skipped = false) =>
  [0, 1, 2].map(i => optionClass(i, { submitted: true, skipped, selected, correctIndex }))

describe('optionClass with the tutor verdict', () => {
  const tutor = (selected: number, tutorCorrect: boolean | undefined) =>
    [0, 1, 2].map(i => optionClass(i, { submitted: true, skipped: false, selected, correctIndex: 2, tutorCorrect }))

  it('marks a wrong pick red and the card correct_index green', () => {
    expect(tutor(0, false)).toEqual(['option-wrong', 'option-default option-disabled', 'option-correct'])
  })

  it('marks a right pick green only, even when it is not the card correct_index', () => {
    expect(tutor(1, true)).toEqual(['option-default option-disabled', 'option-correct', 'option-default option-disabled'])
  })

  it('stays neutral before the verdict', () => {
    expect(tutor(0, undefined)).toEqual(['option-selected', 'option-default option-disabled', 'option-default option-disabled'])
  })
})

describe('optionClass without a verdict', () => {
  it('marks nothing when skipped', () => {
    expect(classes(0, 2, true)).toEqual(Array(3).fill('option-default option-disabled'))
  })

  it('shows the pick as selected before submit', () => {
    expect(optionClass(1, { submitted: false, skipped: false, selected: 1, correctIndex: 2 })).toBe('option-selected')
  })
})
