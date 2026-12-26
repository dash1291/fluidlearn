import { readMultipleChoiceOptions } from '@/cards/multipleChoiceOptions';
import { optionState, type OptionState } from '@/cards/optionState';
import { readMultipleChoiceOptions as websiteRead } from '../../../../src/lang-app/tools/multipleChoiceOptions';
import { optionClass } from '../../../../src/lang-app/tools/components/optionClass';

const classToState: Record<string, OptionState> = {
  'option-default': 'default',
  'option-selected': 'selected',
  'option-correct': 'correct',
  'option-wrong': 'wrong',
  'option-default option-disabled': 'disabled',
};

describe('optionState', () => {
  it('matches the website optionClass on every combination', () => {
    let count = 0;
    for (const submitted of [false, true])
      for (const skipped of [false, true])
        for (const selected of [null, 0, 1, 2])
          for (const correctIndex of [0, 1, 2])
            for (const tutorCorrect of [undefined, true, false])
              for (let idx = 0; idx < 3; idx++) {
                const ctx = { submitted, skipped, selected, correctIndex, tutorCorrect };
                expect(optionState(idx, ctx)).toBe(classToState[optionClass(idx, ctx)]);
                count++;
              }
    expect(count).toBe(2 * 2 * 4 * 3 * 3 * 3);
  });
});

describe('readMultipleChoiceOptions', () => {
  it('matches the website on a table of inputs', () => {
    const inputs: unknown[] = [
      ['a', 'b'],
      '["a","b","c"]',
      '[1,2]',
      [1, 'a'],
      'not json',
      '{"a":1}',
      null,
      undefined,
      42,
      [],
      '[]',
    ];
    for (const input of inputs) expect(readMultipleChoiceOptions(input)).toEqual(websiteRead(input));
  });
});
