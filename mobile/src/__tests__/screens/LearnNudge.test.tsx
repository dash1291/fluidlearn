import { View as MockView } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { asNudge, dismissKey, LearnNudge } from '@/screens/learn/LearnNudge';

jest.mock('expo-sqlite/localStorage/install', () => ({}));
jest.mock('expo-router', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <MockView testID={`link:${href}`}>{children}</MockView>,
}));

const store = new Map<string, string>();
const fetchMock = jest.fn();
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

beforeEach(() => {
  store.clear();
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  };
});

describe('LearnNudge', () => {
  it('uses the website key scheme', () => {
    expect(dismissKey('kannada', 'practise')).toBe('learn-nudge-dismissed:kannada:practise');
  });

  it('reads only the two verdicts from the bootstrap', () => {
    expect(asNudge('practise')).toBe('practise');
    expect(asNudge('learn')).toBe('learn');
    expect(asNudge('x')).toBeNull();
    expect(asNudge(null)).toBeNull();
  });

  it('shows the practise line with a link to practice', async () => {
    await render(<LearnNudge nudge="practise" language="kannada" />);
    expect(await screen.findByText("You've got some practice to do")).toBeTruthy();
    expect(screen.getByTestId('link:/learn/kannada/practice')).toBeTruthy();
    expect(screen.getByText('Practise now')).toBeTruthy();
  });

  it('shows the learn line without a link', async () => {
    await render(<LearnNudge nudge="learn" language="kannada" />);
    expect(await screen.findByText("You've got these down. Ready for something new?")).toBeTruthy();
    expect(screen.queryByText('Practise now')).toBeNull();
  });

  it('shows nothing without a nudge or when coming from practice', async () => {
    await render(<LearnNudge nudge={null} language="kannada" />);
    expect(screen.queryByTestId('learn-nudge')).toBeNull();
    await render(<LearnNudge nudge="practise" language="kannada" fromPractice />);
    expect(screen.queryByTestId('learn-nudge')).toBeNull();
  });

  it('dismiss hides the line, stores today under the key and sends nothing to the server', async () => {
    await render(<LearnNudge nudge="practise" language="kannada" />);
    await fireEvent.press(await screen.findByText('Dismiss'));
    expect(screen.queryByTestId('learn-nudge')).toBeNull();
    expect(store.get('learn-nudge-dismissed:kannada:practise')).toBe(today());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stays hidden when dismissed today and returns on another day or for another verdict', async () => {
    store.set('learn-nudge-dismissed:kannada:practise', today());
    await render(<LearnNudge nudge="practise" language="kannada" />);
    expect(screen.queryByTestId('learn-nudge')).toBeNull();

    store.set('learn-nudge-dismissed:kannada:practise', '2000-01-01');
    await render(<LearnNudge nudge="practise" language="kannada" />);
    expect(await screen.findByTestId('learn-nudge')).toBeTruthy();
  });

  it('shows the new verdict at once when only the other verdict was dismissed', async () => {
    store.set('learn-nudge-dismissed:kannada:practise', today());
    await render(<LearnNudge nudge="learn" language="kannada" />);
    expect(await screen.findByTestId('learn-nudge')).toBeTruthy();
  });

  it('hides the line for the rest of the screen when storage fails', async () => {
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: () => {
        throw new Error('x');
      },
      setItem: () => {
        throw new Error('x');
      },
    };
    await render(<LearnNudge nudge="learn" language="kannada" />);
    await fireEvent.press(await screen.findByText('Dismiss'));
    expect(screen.queryByTestId('learn-nudge')).toBeNull();
  });
});
