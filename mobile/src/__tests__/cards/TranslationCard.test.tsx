import { fireEvent, render, screen } from '@testing-library/react-native';

import { LessonProvider } from '@/cards/lessonContext';
import { TranslationCard } from '@/cards/TranslationCard';
import { colors } from '@/theme/tokens';
import { WithVerdict } from '../../../testing/withVerdict';

const toTarget = { prompt: 'Good morning', direction: 'to_target' as const, correct_answer: 'shubhodaya', acceptable_answers: ['subhodaya'] };
const toNative = { prompt: 'shubhodaya', direction: 'to_native' as const, correct_answer: 'Good morning' };

function card(props: Partial<React.ComponentProps<typeof TranslationCard>> = {}, verdict?: { correct: boolean; correctForm?: string }) {
  return (
    <LessonProvider value={{ languageName: 'Kannada' }}>
      <WithVerdict cardId="c1" verdict={verdict}>
        <TranslationCard input={toTarget} submitted={false} toolCallId="c1" onSubmit={jest.fn()} {...props} />
      </WithVerdict>
    </LessonProvider>
  );
}

describe('TranslationCard', () => {
  it('renders fresh to_target: label, direction label, glossed prompt, two-line input, disabled Submit', async () => {
    await render(card());
    expect(screen.getByText('Translation')).toBeTruthy();
    expect(screen.getByText('Translate to target language')).toBeTruthy();
    expect(screen.getByText('Good morning')).toHaveStyle({ fontSize: 15, fontWeight: '400', color: colors.textMuted });
    const field = screen.getByPlaceholderText('Type your translation...');
    expect(field.props.multiline).toBe(true);
    expect(field.props.numberOfLines).toBe(2);
    expect(field).toHaveStyle({ fontSize: 16, borderWidth: 1.5, borderRadius: 6 });
    expect(screen.queryByText('shubhodaya')).toBeNull();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  });

  it('renders to_native: Translate to English and a full-weight prompt', async () => {
    await render(card({ input: toNative }));
    expect(screen.getByText('Translate to English')).toBeTruthy();
    expect(screen.getByText('shubhodaya')).toHaveStyle({ fontSize: 18, fontWeight: '600', color: colors.text });
  });

  it('submits the trimmed answer from Submit and from Enter, never an empty one', async () => {
    const onSubmit = jest.fn();
    await render(card({ onSubmit }));
    const field = screen.getByPlaceholderText('Type your translation...');
    expect(field.props.submitBehavior).toBe('submit');
    await fireEvent(field, 'submitEditing');
    expect(onSubmit).not.toHaveBeenCalled();
    await fireEvent.changeText(field, '  shubhodaya  ');
    await fireEvent.press(screen.getByText('Submit'));
    expect(onSubmit).toHaveBeenLastCalledWith({ answer: 'shubhodaya', toolCallId: 'c1' });
    await fireEvent(field, 'submitEditing');
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it('submitted right: correct box and band', async () => {
    await render(card({ submitted: true, result: { answer: 'shubhodaya', toolCallId: 'c1' } }, { correct: true }));
    expect(screen.getByTestId('translation-result')).toHaveStyle({ backgroundColor: colors.correctBg, borderColor: colors.correct, borderWidth: 1.5 });
    expect(screen.getByText('shubhodaya')).toHaveStyle({ color: colors.correct, fontSize: 18, fontWeight: '600' });
    expect(screen.getByText('Correct')).toBeTruthy();
    expect(screen.queryByPlaceholderText('Type your translation...')).toBeNull();
  });

  it('submitted wrong: wrong box and the correct form in the band', async () => {
    await render(card({ submitted: true, result: { answer: 'x', toolCallId: 'c1' } }, { correct: false, correctForm: 'shubhodaya' }));
    expect(screen.getByTestId('translation-result')).toHaveStyle({ backgroundColor: colors.wrongBg, borderColor: colors.wrong });
    expect(screen.getByText('Answer: shubhodaya')).toBeTruthy();
  });

  it('submitted without a verdict: plain box, no band', async () => {
    await render(card({ submitted: true, result: { answer: 'x', toolCallId: 'c1' } }));
    expect(screen.getByTestId('translation-result')).toHaveStyle({ borderColor: colors.text });
    expect(screen.queryByTestId('feedback-band')).toBeNull();
  });

  it('skipped: a dash in the muted box and no band', async () => {
    await render(card({ submitted: true, result: { skipped: true } as never }, { correct: false }));
    expect(screen.getByText('—')).toHaveStyle({ color: colors.textMuted });
    expect(screen.getByTestId('translation-result')).toHaveStyle({ borderColor: colors.border });
    expect(screen.queryByTestId('feedback-band')).toBeNull();
  });
});
