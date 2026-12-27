import { act, render, screen } from '@testing-library/react-native';
import { Keyboard, View as MockView } from 'react-native';

import { BottomBar } from '@/screens/learn/BottomBar';

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <MockView testID={`link:${href}`}>{children}</MockView>
  ),
}));

type Handler = () => void;
let handlers: Record<string, Handler>;

beforeEach(() => {
  handlers = {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, cb: Handler) => {
    handlers[event] = cb;
    return { remove: jest.fn() };
  }) as unknown as typeof Keyboard.addListener);
});

afterEach(() => jest.restoreAllMocks());

describe('BottomBar', () => {
  it('shows the mode switch with the active mode', async () => {
    await render(<BottomBar language="kannada" active="practice" />);
    expect(screen.getByTestId('bottom-bar')).toBeTruthy();
    expect(screen.getByTestId('mode-practice')).toHaveProp('accessibilityState', { selected: true });
    expect(screen.getByTestId('mode-learn')).toHaveProp('accessibilityState', { selected: false });
  });

  it('hides while the keyboard is shown and returns when it hides', async () => {
    await render(<BottomBar language="kannada" active="learn" />);
    await act(async () => handlers.keyboardDidShow());
    expect(screen.queryByTestId('bottom-bar')).toBeNull();
    await act(async () => handlers.keyboardDidHide());
    expect(screen.getByTestId('bottom-bar')).toBeTruthy();
  });
});
