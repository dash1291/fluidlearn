import { colors, faded, radii, typeScale } from '@/theme/tokens';

describe('tokens', () => {
  it('holds the website colours', () => {
    expect(colors).toMatchObject({
      surface: '#f8f8f7',
      card: '#ffffff',
      border: '#e5e5e3',
      text: '#1a1a18',
      textMuted: '#5e5e59',
      accent: '#0e6b5c',
      accentHover: '#0a5a4d',
      accentTint: '#e6f1ee',
      userBubble: '#efede8',
      completed: '#f1f0ec',
      correct: '#2f7d4f',
      correctBg: '#e8f3ec',
      wrong: '#b4443a',
      wrongBg: '#f8e9e6',
      overlay: 'rgba(26,26,24,0.35)',
    });
  });

  it('holds the website scale', () => {
    expect(faded).toBe(0.65);
    expect(radii).toEqual({ control: 6, card: 14, pill: 9999 });
    expect(typeScale).toEqual({ small: 13, body: 15, large: 18, title: 24 });
  });
});
