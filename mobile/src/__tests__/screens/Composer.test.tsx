import { fireEvent, render, screen } from '@testing-library/react-native';

import { Composer } from '@/screens/learn/Composer';

const onSend = jest.fn();
beforeEach(() => onSend.mockReset());

const input = () => screen.getByPlaceholderText('Message your Kannada tutor...');

describe('Composer', () => {
  it('disables Send when the input is empty or blank', async () => {
    await render(<Composer languageName="Kannada" isStreaming={false} onSend={onSend} />);
    expect(screen.getByLabelText('Send')).toBeDisabled();

    await fireEvent.changeText(input(), '   ');
    await fireEvent.press(screen.getByLabelText('Send'));
    expect(onSend).not.toHaveBeenCalled();
  });

  it('disables Send while streaming', async () => {
    await render(<Composer languageName="Kannada" isStreaming onSend={onSend} />);
    await fireEvent.changeText(input(), 'hello');

    expect(screen.getByLabelText('Send')).toBeDisabled();
    await fireEvent.press(screen.getByLabelText('Send'));
    expect(onSend).not.toHaveBeenCalled();
  });

  it('sends the trimmed text and clears the input', async () => {
    await render(<Composer languageName="Kannada" isStreaming={false} onSend={onSend} />);

    await fireEvent.changeText(input(), '  hello there \n');
    await fireEvent.press(screen.getByLabelText('Send'));

    expect(onSend).toHaveBeenCalledWith('hello there');
    expect(input().props.value).toBe('');
  });

  it('is multiline at 16px so Enter inserts a newline', async () => {
    await render(<Composer languageName="Kannada" isStreaming={false} onSend={onSend} />);

    expect(input().props.multiline).toBe(true);
    expect(input().props.onSubmitEditing).toBeUndefined();
    expect(input()).toHaveStyle({ fontSize: 16 });
  });
});
