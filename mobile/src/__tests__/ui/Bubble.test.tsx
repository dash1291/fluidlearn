import { render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';
import { Bubble } from '@/ui/Bubble';

describe('Bubble', () => {
  it('renders the user variant on the user bubble colour', async () => {
    await render(<Bubble variant="user">hello</Bubble>);
    expect(screen.getByText('hello')).toBeTruthy();
    expect(screen.getByTestId('bubble-user')).toHaveStyle({ backgroundColor: colors.userBubble });
  });

  it('renders the assistant variant without a background', async () => {
    await render(<Bubble variant="assistant">tutor</Bubble>);
    expect(screen.getByText('tutor')).toBeTruthy();
    expect(screen.getByTestId('bubble-assistant')).not.toHaveStyle({
      backgroundColor: colors.userBubble,
    });
  });

  it('renders the error variant on the wrong background with a wrong border', async () => {
    await render(<Bubble variant="error">broke</Bubble>);
    expect(screen.getByText('broke')).toBeTruthy();
    expect(screen.getByTestId('bubble-error')).toHaveStyle({
      backgroundColor: colors.wrongBg,
      borderColor: colors.wrong,
      borderWidth: 1,
    });
  });
});
