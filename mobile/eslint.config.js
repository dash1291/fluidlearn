// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

const fluidUiPath = {
  name: '@fluid/ui',
  message: 'Import from @fluid/ui/hooks or @fluid/ui/types; the root pulls in server and browser code.',
};
const fluidUiPattern = {
  regex: '^@fluid/ui/(server|widgets)(/|$)',
  message: 'Server and widget code is web-only. Use @fluid/ui/hooks or @fluid/ui/types.',
};
const websiteSrcPattern = {
  regex: '^(\\.\\./)+src(/|$)|^@/\\.\\.',
  message: 'mobile/ must not import from the website source.',
};

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [fluidUiPath], patterns: [fluidUiPattern, websiteSrcPattern] },
      ],
    },
  },
  {
    // Reads the website's language list at test time to catch drift; app code may not.
    files: ['src/__tests__/config/languages.test.ts'],
    rules: {
      'no-restricted-imports': ['error', { paths: [fluidUiPath], patterns: [fluidUiPattern] }],
    },
  },
]);
