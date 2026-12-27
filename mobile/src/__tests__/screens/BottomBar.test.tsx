import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import { BottomBar } from '@/screens/learn/BottomBar';

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: jest.fn() }),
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
  it('shows the tabs with the active mode', async () => {
    await render(<BottomBar language="kannada" active="practice" />);
    expect(screen.getByTestId('bottom-bar')).toBeTruthy();
    expect(screen.getByTestId('mode-practice')).toHaveProp('accessibilityState', { selected: true });
    expect(screen.getByTestId('mode-learn')).toHaveProp('accessibilityState', { selected: false });
    expect(screen.queryByTestId('tab-vocabulary')).toBeNull();
  });

  it('passes the Vocabulary handler to the tab', async () => {
    const open = jest.fn();
    await render(<BottomBar language="kannada" active="learn" onOpenVocabulary={open} />);
    await fireEvent.press(screen.getByTestId('tab-vocabulary'));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('hides while the keyboard is shown and returns when it hides', async () => {
    await render(<BottomBar language="kannada" active="learn" />);
    await act(async () => handlers.keyboardDidShow());
    expect(screen.queryByTestId('bottom-bar')).toBeNull();
    await act(async () => handlers.keyboardDidHide());
    expect(screen.getByTestId('bottom-bar')).toBeTruthy();
  });
});
