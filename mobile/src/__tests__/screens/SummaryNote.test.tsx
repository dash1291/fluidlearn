import { fireEvent, render, screen } from '@testing-library/react-native';

import { SummaryNote } from '@/screens/learn/SummaryNote';
import { colors, radii } from '@/theme/tokens';

describe('SummaryNote', () => {
  it('shows the pill and hides the text until View summary is pressed, and toggles it', async () => {
    await render(<SummaryNote text="We covered greetings." />);

    expect(screen.getByText('Earlier conversation summarized')).toBeTruthy();
    expect(screen.getByTestId('summary-pill')).toHaveStyle({ borderRadius: radii.pill, borderColor: colors.border, borderWidth: 1 });
    expect(screen.queryByText('We covered greetings.')).toBeNull();

    await fireEvent.press(screen.getByText('View summary'));
    expect(screen.getByText('We covered greetings.')).toBeTruthy();

    await fireEvent.press(screen.getByText('View summary'));
    expect(screen.queryByText('We covered greetings.')).toBeNull();
  });
});
