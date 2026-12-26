const preset = require('jest-expo/jest-preset');

module.exports = {
  ...preset,
  setupFiles: [...(preset.setupFiles ?? []), '<rootDir>/jest.setup.js'],
  // Website files read by drift tests sit outside mobile/ and need its Babel helpers.
  modulePaths: ['<rootDir>/node_modules'],
  moduleNameMapper: {
    ...preset.moduleNameMapper,
    // @fluid/ui's exports map has only "import" and "types" conditions; Jest resolves "require".
    '^@fluid/ui/hooks$': '<rootDir>/node_modules/@fluid/ui/src/hooks/useAgent.ts',
    // lucide-react-native's exports map serves an ESM .mjs under the react-native condition.
    '^lucide-react-native$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
    // marked's ESM build has \p{...} regexes that jest's Babel preset rewrites into ones that lex bold wrongly; Metro keeps them.
    '^marked$': '<rootDir>/node_modules/marked/lib/marked.umd.js',
    '^@fluid/ui/types$': '<rootDir>/node_modules/@fluid/ui/src/types.ts',
  },
  transformIgnorePatterns: preset.transformIgnorePatterns.map((pattern) =>
    pattern.replace('standard-navigation)', 'standard-navigation|@fluid/ui|github-slugger|@jsamr)'),
  ),
};
