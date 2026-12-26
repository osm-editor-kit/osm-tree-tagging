import { defineConfig } from 'oxlint'

export default defineConfig({
  plugins: ['typescript', 'import'],
  categories: {
    correctness: 'error',
    suspicious: 'error',
  },
  env: {
    es2024: true,
    node: true,
  },
  rules: {
    'typescript/switch-exhaustiveness-check': 'error',
    'import/no-unassigned-import': 'off',
  },
  overrides: [
    {
      files: ['**/*.{test,spec}.ts'],
      env: { vitest: true },
    },
  ],
  ignorePatterns: ['**/node_modules/**', '**/dist/**', '**/generated/**'],
})
