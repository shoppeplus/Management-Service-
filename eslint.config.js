import { boundaryRule } from './scripts/module-boundaries.mjs'
import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'

export default tseslint.config(
  { ignores: ['dist', 'node_modules', '.vite', 'tmp/**'] },
  js.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}', 'server/modules/**/*.mjs'],
    ignores: ['**/*.test.*', '**/*.spec.*'],
    plugins: { architecture: { rules: { 'public-entry': boundaryRule } } },
    rules: { 'architecture/public-entry': 'error' },
  },

  ...tseslint.configs.recommended,
  {
    files: ['server/**/*.mjs'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  {
    files: ['src/{types,lib,services,components}/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(^|/)modules/',
              message: 'Shared layers may only depend on shared contracts and implementations.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/modules/**/*.{ts,tsx}'],
    ignores: ['src/modules/**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../*/*.css', '../../*/*.css', '!../../components/**'],
              message: 'Import local feature styles or a shared stylesheet from components.',
            },
            {
              regex:
                '^(?:\\.\\./)+(?!(?:components|lib|types|i18n|services|ui)/)[^./][^/]*/(?:ui(?:/|$)|(?:context|domain|labels|errors|access|metrics|carriers)$|[^/]*(?:Page|Panel|Form|Reports|Management)$)',
              message:
                'Quy tắc 1 (AGENTS.md): Cấm import ngang file/component nội bộ giữa các module. Chỉ được import types.ts, service.ts hoặc dùng shared components/lib.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['server/modules/**/*.mjs'],
    ignores: ['server/modules/**/*.test.mjs'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex:
                '^(?:\\.\\./)+(?:modules/)?(?!lib/|test-support/)[^./][^/]*/(?!service\\.mjs$|types\\.mjs$)[^/]+\\.mjs$',
              message:
                'Quy tắc 1 (AGENTS.md): Không import trực tiếp repository/routes nội bộ của module backend khác.',
            },
          ],
        },
      ],
    },
  },
)
