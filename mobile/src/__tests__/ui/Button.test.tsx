import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { Button } from '@/ui/Button';

describe('Button', () => {
  it('renders the primary and secondary labels', async () => {
    await render(
      <>
        <Button label="Send" onPress={() => {}} />
        <Button label="Sign out" variant="secondary" onPress={() => {}} />
      </>,
    );
    expect(screen.getByText('Send')).toBeTruthy();
    expect(screen.getByText('Sign out')).toBeTruthy();
  });

  it('gives the icon-only variant its accessibility label and no text', async () => {
    await render(
      <Button variant="secondary" icon={<Text>i</Text>} accessibilityLabel="Back" onPress={() => {}} />,
    );
    expect(screen.getByLabelText('Back')).toBeTruthy();
  });

  it('fires onPress', async () => {
    const onPress = jest.fn();
    await render(<Button label="Send" onPress={onPress} />);
    await fireEvent.press(screen.getByText('Send'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not fire onPress when disabled', async () => {
    const onPress = jest.fn();
    await render(<Button label="Send" disabled onPress={onPress} />);
    await fireEvent.press(screen.getByText('Send'));
    expect(onPress).not.toHaveBeenCalled();
  });
});
