import type { ViewStyle } from 'react-native';

export const colors = {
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
  onAccent: '#ffffff',
} as const;

export const faded = 0.65;

export const elevation: ViewStyle = {
  shadowColor: '#1a1a18',
  shadowOpacity: 0.08,
  shadowRadius: 6,
  shadowOffset: { width: 0, height: 2 },
  elevation: 3,
};

export const radii = { control: 6, card: 14, pill: 9999 } as const;

export const typeScale = { small: 13, body: 15, large: 18, title: 24 } as const;

export const weights = { regular: '400', medium: '500', semibold: '600' } as const;

export const lineHeights = { body: 1.5, assistant: 1.6 } as const;

export const spacing = {
  cardPadding: 20,
  cardPaddingCompact: 16,
  messageGap: 12,
  headerTop: 10,
  headerSide: 16,
  headerBottom: 8,
  optionPaddingY: 11,
  optionPaddingX: 14,
  minTap: 40,
  optionMinHeight: 44,
} as const;
