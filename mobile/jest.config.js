const preset = require('jest-expo/jest-preset');

module.exports = {
  ...preset,
  moduleNameMapper: {
    ...preset.moduleNameMapper,
    // @fluid/ui's exports map has only "import" and "types" conditions; Jest resolves "require".
    '^@fluid/ui/hooks$': '<rootDir>/node_modules/@fluid/ui/src/hooks/useAgent.ts',
    '^@fluid/ui/types$': '<rootDir>/node_modules/@fluid/ui/src/types.ts',
  },
  transformIgnorePatterns: preset.transformIgnorePatterns.map((pattern) =>
    pattern.replace('standard-navigation)', 'standard-navigation|@fluid/ui)'),
  ),
};
