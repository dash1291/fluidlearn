import { SUPPORTED_LANGUAGES as website } from '../../../../src/lang-app/config';
import { getLanguage, SUPPORTED_LANGUAGES } from '@/config/languages';

describe('languages', () => {
  it('equals the website list', () => {
    expect(SUPPORTED_LANGUAGES).toEqual(website);
    expect(SUPPORTED_LANGUAGES).toHaveLength(10);
  });

  it('finds a language by code', () => {
    expect(getLanguage('kannada')).toMatchObject({ name: 'Kannada', nativeName: 'ಕನ್ನಡ' });
  });

  it('returns undefined for an unknown code', () => {
    expect(getLanguage('klingon')).toBeUndefined();
  });
});
