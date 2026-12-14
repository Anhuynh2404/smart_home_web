import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'dist-demo', 'node_modules', 'reports', 'tools'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  // Architectural layer boundary rules (WEB-NFR-006): Domain must never import React, Firebase, data, or features
  {
    files: ['src/domain/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react', 'react-*'],
              message: 'Domain layer must remain independent of React.',
            },
            {
              group: ['firebase', 'firebase/*'],
              message: 'Domain layer must remain independent of Firebase.',
            },
            {
              group: ['@/data/*', '@/features/*', '@/app/*', '@/shared/components/*'],
              message: 'Domain layer cannot import outer layers.',
            },
          ],
        },
      ],
    },
  },
  // Presentation & features must never import Firebase directly
  {
    files: ['src/features/**/*.{ts,tsx}', 'src/shared/**/*.{ts,tsx}', 'src/app/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['firebase', 'firebase/*'],
              message: 'UI/App layers must not import Firebase directly; use DataProvider.',
            },
            {
              group: ['@/data/mocks/*'],
              message:
                'UI/App layers must consume DataProvider/FaceServiceProvider abstractions, never mock implementations directly.',
            },
          ],
        },
      ],
    },
  }
);
