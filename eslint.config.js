import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  js.configs.recommended,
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
    files: ['src/modules/**/*.{ts,tsx}'],
    ignores: ['src/modules/**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '../*/ui/*',
                '../*/ui',
                '../*/context',
                '../*/domain',
                '../*/labels',
                '../*/errors',
                '../*/access',
                '../*/metrics',
                '../*/carriers',
                '../*/*Page',
                '../*/*Panel',
                '../*/*Form',
                '../*/*Reports',
                '../*/*Management',
              ],
              message:
                'Quy tắc 1 (AGENTS.md): Cấm import ngang file/component nội bộ giữa các module. Chỉ được import types.ts, service.ts hoặc dùng shared components/lib.',
            },
          ],
        },
      ],
    },
  },
)
