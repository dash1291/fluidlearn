import { Platform } from 'react-native';

import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { weights } from './tokens';

export const displayFontFamily = 'Fraunces_600SemiBold';

export const fontsToLoad = { [displayFontFamily]: Fraunces_600SemiBold };

export const displayText = { fontFamily: displayFontFamily, fontWeight: weights.semibold } as const;

export const monoFontFamily = Platform.select({ ios: 'Menlo', default: 'monospace' });
