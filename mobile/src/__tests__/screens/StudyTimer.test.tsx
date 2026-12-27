import { render, screen } from '@testing-library/react-native';

import { StudyTimer } from '@/screens/learn/StudyTimer';
import { colors } from '@/theme/tokens';

describe('StudyTimer', () => {
  it('shows only the session time as m:ss, muted, with no caption', async () => {
    await render(<StudyTimer sessionSeconds={65} />);
    expect(screen.getByText('1:05')).toHaveStyle({ color: colors.textMuted, fontSize: 13 });
    expect(screen.getByTestId('study-timer')).toBeTruthy();
    expect(screen.queryByText(/This session/)).toBeNull();
    expect(screen.queryByText(/Total/)).toBeNull();
  });
});
