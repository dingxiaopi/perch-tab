import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '.wxt/**',
      '.output/**',
      'dist-web/**',
      'dist-site/**',
      'dist-public/**',
      'release/**',
      'test-results/**',
      'playwright-report/**',
      'node_modules/**',
      'src/public/**',
    ],
  },
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      globals: Object.fromEntries(
        ['console', 'process', 'fetch', 'URL', 'URLSearchParams', 'Buffer', 'setTimeout'].map(
          (g) => [g, 'readonly'],
        ),
      ),
    },
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
);
