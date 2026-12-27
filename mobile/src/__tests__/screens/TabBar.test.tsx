import { fireEvent, render, screen } from '@testing-library/react-native';

import { TabBar } from '@/screens/learn/TabBar';
import { colors } from '@/theme/tokens';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace }) }));

beforeEach(() => mockReplace.mockReset());

describe('TabBar', () => {
  it('shows Learn, Practice and Vocabulary', async () => {
    await render(<TabBar language="kannada" active="learn" onOpenVocabulary={jest.fn()} />);
    expect(screen.getByText('Learn')).toBeTruthy();
    expect(screen.getByText('Practice')).toBeTruthy();
    expect(screen.getByText('Vocabulary')).toBeTruthy();
  });

  it('colours only the active tab with the accent and never selects Vocabulary', async () => {
    await render(<TabBar language="kannada" active="practice" onOpenVocabulary={jest.fn()} />);
    expect(screen.getByTestId('mode-practice')).toHaveProp('accessibilityState', { selected: true });
    expect(screen.getByTestId('mode-learn')).toHaveProp('accessibilityState', { selected: false });
    expect(screen.getByTestId('tab-vocabulary')).toHaveProp('accessibilityState', { selected: false });
    expect(screen.getByText('Practice')).toHaveStyle({ color: colors.accent });
    expect(screen.getByText('Learn')).toHaveStyle({ color: colors.textMuted });
    expect(screen.getByText('Vocabulary')).toHaveStyle({ color: colors.textMuted });
  });

  it('replaces the route when the other mode is pressed', async () => {
    await render(<TabBar language="kannada" active="learn" onOpenVocabulary={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('mode-practice'));
    expect(mockReplace).toHaveBeenCalledWith('/learn/kannada/practice');
  });

  it('replaces with the Learn route from Practice', async () => {
    await render(<TabBar language="kannada" active="practice" onOpenVocabulary={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('mode-learn'));
    expect(mockReplace).toHaveBeenCalledWith('/learn/kannada');
  });

  it('does nothing when the active tab is pressed', async () => {
    await render(<TabBar language="kannada" active="learn" onOpenVocabulary={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('mode-learn'));
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('calls the handler from Vocabulary and does not navigate', async () => {
    const open = jest.fn();
    await render(<TabBar language="kannada" active="learn" onOpenVocabulary={open} />);
    await fireEvent.press(screen.getByTestId('tab-vocabulary'));
    expect(open).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('leaves Vocabulary out when there is no handler', async () => {
    await render(<TabBar language="kannada" active="learn" />);
    expect(screen.queryByTestId('tab-vocabulary')).toBeNull();
  });
});
