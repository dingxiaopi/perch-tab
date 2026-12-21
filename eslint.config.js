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
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // 新规范的组件：请求和存储只能写在 data.ts，见 docs/WIDGETS.md
    files: ['src/widgets/*/**/*.{ts,tsx}'],
    ignores: ['src/widgets/panels/**', 'src/widgets/*/data.ts', '**/*.test.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...['fetch', 'localStorage', 'sessionStorage', 'indexedDB', 'XMLHttpRequest'].map(
          (name) => ({ name, message: '请求和存储请写在组件的 data.ts 里。' }),
        ),
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: '@/store/data', message: '请用 useWidgetConfig 读写组件配置。' }],
        },
      ],
    },
  },
);
