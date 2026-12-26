import { render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';
import { FeedbackBand } from '@/ui/FeedbackBand';

describe('FeedbackBand', () => {
  it('shows Correct on the correct colours', async () => {
    await render(<FeedbackBand correct />);
    expect(screen.getByText('Correct')).toBeTruthy();
    expect(screen.getByTestId('feedback-band')).toHaveStyle({ backgroundColor: colors.correctBg });
    expect(screen.queryByText(/Answer:/)).toBeNull();
  });

  it('shows Not quite with the answer on the wrong colours', async () => {
    await render(<FeedbackBand correct={false} answer="namaskara" />);
    expect(screen.getByText('Not quite')).toBeTruthy();
    expect(screen.getByText('Answer: namaskara')).toBeTruthy();
    expect(screen.getByTestId('feedback-band')).toHaveStyle({ backgroundColor: colors.wrongBg });
  });

  it('omits the answer line when none is given', async () => {
    await render(<FeedbackBand correct={false} />);
    expect(screen.getByText('Not quite')).toBeTruthy();
    expect(screen.queryByText(/Answer:/)).toBeNull();
  });
});
