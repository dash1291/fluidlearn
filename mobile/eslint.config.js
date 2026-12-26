// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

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
        {
          paths: [
            {
              name: '@fluid/ui',
              message: 'Import from @fluid/ui/hooks or @fluid/ui/types; the root pulls in server and browser code.',
            },
          ],
          patterns: [
            {
              regex: '^@fluid/ui/(server|widgets)(/|$)',
              message: 'Server and widget code is web-only. Use @fluid/ui/hooks or @fluid/ui/types.',
            },
            {
              regex: '^(\\.\\./)+src(/|$)|^@/\\.\\.',
              message: 'mobile/ must not import from the website source.',
            },
          ],
        },
      ],
    },
  },
]);
