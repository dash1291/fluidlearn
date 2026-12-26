import { render, screen } from '@testing-library/react-native';

import { StudyTimer } from '@/screens/learn/StudyTimer';
import { colors } from '@/theme/tokens';

describe('StudyTimer', () => {
  it('shows the session and the total in the website format', async () => {
    await render(<StudyTimer sessionSeconds={65} totalSeconds={3725} />);
    expect(screen.getByText('This session 1:05')).toBeTruthy();
    expect(screen.getByText('Total 1h 2m')).toBeTruthy();
    expect(screen.getByText('This session 1:05')).toHaveStyle({ color: colors.textMuted, fontSize: 13 });
  });
});
