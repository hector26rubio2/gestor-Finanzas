const ts = require('@typescript-eslint/parser');
const plugin = require('@typescript-eslint/eslint-plugin');

const prohibir = (grupos) => ({
  'no-restricted-imports': ['error', { patterns: grupos.map(([group, message]) => ({ group, message })) }],
});

const capas = [
  {
    files: ['src/app/core/**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: prohibir([[['@ui/*', '@shared/*', '@features/*', '@pages/*'], 'core no depende de capas superiores']]),
  },
  {
    files: ['src/app/shared/**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: prohibir([[['@features/*', '@pages/*'], 'shared no depende de features ni pages']]),
  },
  {
    files: ['src/app/features/**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: prohibir([[['@pages/*'], 'features no depende de pages']]),
  },
  {
    files: ['src/app/ui/**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: prohibir([
      [['@features/*', '@pages/*', '@shared/*'], 'ui no depende de features, pages ni shared'],
      [
        [
          '@core/api/*',
          '@core/state',
          '@core/state/*',
          '@core/routing/*',
          '@core/session/*',
          '@core/saldos/*',
          '@core/http/*',
          '@core/arranque/*',
          '@core/notifications/*',
          '@core/pwa/*',
          '@core/telemetry/*',
        ],
        'ui solo usa @core/i18n y @core/utils',
      ],
    ]),
  },
];

module.exports = [
  { ignores: ['dist/**'] },
  {
    files: ['**/*.ts'],
    languageOptions: { parser: ts },
    plugins: { '@typescript-eslint': plugin },
    rules: { ...plugin.configs.recommended.rules, '@typescript-eslint/no-explicit-any': 'off' },
  },
  ...capas,
];
