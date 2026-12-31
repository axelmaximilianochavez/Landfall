// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // TypeScript checks this too, and the rule cannot read expo-notifications 58.
    files: ['**/*.ts', '**/*.tsx'],
    rules: { 'import/namespace': 'off' },
  },
  {
    // The whole package puts every font in the app, 5 MB. Import one: '@expo/vector-icons/AntDesign'.
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ regex: '^@expo/vector-icons$|^@expo-google-fonts/[^/]+$' }] }],
    },
  },
]);
