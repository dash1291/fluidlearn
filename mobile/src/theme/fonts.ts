import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';

export const displayFontFamily = 'Fraunces_600SemiBold';

export const fontsToLoad = { [displayFontFamily]: Fraunces_600SemiBold };

export const displayText = { fontFamily: displayFontFamily, fontWeight: '600' } as const;
