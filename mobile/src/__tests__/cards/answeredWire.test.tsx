import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { idlePlanActions, type PlanDesignActions } from '@/agent/usePlanDesign';
import { streamResponse } from '../../../testing/fakeStream';
import { cardStream, LessonHarness } from '../../../testing/wire';

jest.mock('@/auth/AuthProvider', () => ({
  useAuth: () => ({ getAccessToken: () => 't1' }),
}));

const fetchMock = jest.fn();

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = 'https://fluid.example.com';
  fetchMock.mockReset();
  (globalThis as { fetch: unknown }).fetch = fetchMock;
});

async function showCard(toolName: string, args: Record<string, unknown>, plan?: PlanDesignActions) {
  fetchMock.mockImplementationOnce(async () => streamResponse(cardStream('call_1', toolName, args)));
  fetchMock.mockImplementation(async () => streamResponse({ description: 'done', chunks: ['data: {"type":"done","messages":[]}\n\n'] }));
  await render(<LessonHarness plan={plan} />);
  await waitFor(() => expect(screen.getByTestId('card-frame')).toBeTruthy());
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
}

// The toolResult the hook posts after the learner answers.
async function sentToolResult() {
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  const body = JSON.parse(fetchMock.mock.calls[1][1].body);
  expect(fetchMock.mock.calls[1][1].headers).toMatchObject({ Authorization: 'Bearer t1' });
  return body.toolResult as { toolCallId: string; toolName: string; content: { type: string; text: string }[]; details: unknown };
}

describe('answered cards over the wire', () => {
  it('show_multiple_choice posts the website result and text', async () => {
    await showCard('show_multiple_choice', { question: 'Q?', options: ['namaskara', 'mane'], correct_index: 0 });
    await fireEvent.press(screen.getByTestId('option-1'));
    const r = await sentToolResult();
    expect(r).toMatchObject({ toolCallId: 'call_1', toolName: 'show_multiple_choice' });
    expect(r.details).toEqual({ selected_index: 1, selected: 'mane', toolCallId: 'call_1' });
    expect(r.content).toEqual([{ type: 'text', text: 'User selected "mane".' }]);
  });

  it('show_fill_blank posts the website result and text', async () => {
    await showCard('show_fill_blank', { sentence_template: 'Say ___ now.', correct_answer: 'namaskara', answer_meaning: 'hello' });
    await fireEvent.changeText(screen.getByTestId('blank-input'), ' namaskara ');
    await fireEvent.press(screen.getByText('Submit'));
    const r = await sentToolResult();
    expect(r.details).toEqual({ answer: 'namaskara', toolCallId: 'call_1' });
    expect(r.content).toEqual([{ type: 'text', text: 'User submitted: "namaskara".' }]);
  });

  it('show_translation posts the website result and text', async () => {
    await showCard('show_translation', { prompt: 'Good morning', direction: 'to_target', correct_answer: 'shubhodaya' });
    await fireEvent.changeText(screen.getByPlaceholderText('Type your translation...'), ' shubhodaya ');
    await fireEvent.press(screen.getByText('Submit'));
    const r = await sentToolResult();
    expect(r.details).toEqual({ answer: 'shubhodaya', toolCallId: 'call_1' });
    expect(r.content).toEqual([{ type: 'text', text: 'User submitted: "shubhodaya".' }]);
  });

  it('show_arrange posts the website result and text', async () => {
    await showCard('show_arrange', { words: ['my', 'hello'], correct_order: ['hello', 'my'] });
    await fireEvent.press(screen.getByTestId('available-1'));
    await fireEvent.press(screen.getByTestId('available-0'));
    await fireEvent.press(screen.getByText('Submit'));
    const r = await sentToolResult();
    expect(r.details).toEqual({ order: ['hello', 'my'], toolCallId: 'call_1' });
    expect(r.content).toEqual([{ type: 'text', text: 'User arranged: [hello, my].' }]);
  });

  it('ask_choice posts the choice and the default text', async () => {
    await showCard('ask_choice', { question: 'Next?', options: [{ label: 'Keep going' }, { label: 'Stop' }] });
    await fireEvent.press(screen.getByText('Stop'));
    const r = await sentToolResult();
    expect(r.details).toEqual({ choice: 'Stop' });
    expect(r.content).toEqual([{ type: 'text', text: '{"choice":"Stop"}' }]);
    expect(screen.getByText('You chose: Stop')).toBeTruthy();
  });

  it('show_flashcard posts the rating and the default text', async () => {
    await showCard('show_flashcard', { front: 'neeru', back: 'water', mode: 'reading' });
    await fireEvent.press(screen.getByTestId('flashcard-face'));
    await fireEvent.press(screen.getByText('Hard'));
    const r = await sentToolResult();
    expect(r.details).toEqual({ rating: 'hard' });
    expect(r.content).toEqual([{ type: 'text', text: 'User self-rating: hard' }]);
  });

  it('set_learning_plan posts { accepted: true } with the default text', async () => {
    const plan: PlanDesignActions = {
      ...idlePlanActions,
      storedPlan: () => ({ goal: 'Talk', milestones: [{ id: 'm', title: 'M', units: [{ id: 'u', title: 'U', detail: {} }] }] }),
    };
    await showCard('set_learning_plan', { goal: 'Talk', isDefault: false, level: 'beginner' }, plan);
    await fireEvent.press(screen.getByText('Start Learning'));
    const r = await sentToolResult();
    expect(r.details).toEqual({ accepted: true });
    expect(r.content).toEqual([{ type: 'text', text: '{"accepted":true}' }]);
  });

  it('update_learning_plan acknowledges itself with { accepted: true } when the next unit is ready', async () => {
    await showCard('update_learning_plan', { completedUnitId: 'u1' });
    const r = await sentToolResult();
    expect(r.details).toEqual({ accepted: true });
    expect(r.content).toEqual([{ type: 'text', text: '{"accepted":true}' }]);
  });
});
