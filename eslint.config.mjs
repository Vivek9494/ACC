import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

import accTypography from './tools/eslint-plugin-acc-typography/index.mjs';
import {
  INPUT_COMPONENT_GLOBS,
  SUB_CAPTION_ALLOWLIST,
} from './tools/eslint-plugin-acc-typography/allowlist.mjs';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/coverage/**',
      '**/.expo/**',
      '**/*.tsbuildinfo',
      // Local tool / scratch folders, not part of the codebase.
      '.cursor/**',
      '.impeccable/**',
      '.pnpm-store/**',
      '.restore-tmp/**',
      '.tmp-flicker-frames/**',
      '.vscode/**',
      'node_modules.broken/**',
      // Fixture is linted explicitly in verify scripts, not via `eslint .`
      'tools/eslint-plugin-acc-typography/__fixtures__/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // `_`-prefixed names are intentionally unused (positional params, rest omits).
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
    },
  },
  {
    files: ['**/*.{js,cjs}'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: {
        require: 'readonly',
        module: 'writable',
        exports: 'writable',
        process: 'readonly',
        __dirname: 'readonly',
        __filename: 'readonly',
        Buffer: 'readonly',
        console: 'readonly',
        fetch: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        setInterval: 'readonly',
        clearInterval: 'readonly',
        URL: 'readonly',
        URLSearchParams: 'readonly',
      },
    },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    // Electron renderer / preload scripts run with DOM globals.
    files: ['apps/broadcast-desktop/src/shell.js', 'apps/broadcast-desktop/src/panel-preload.js'],
    languageOptions: {
      globals: { window: 'readonly', document: 'readonly' },
    },
  },
  {
    // jest.mock factories are hoisted and must load modules with require().
    files: ['apps/mobile/test/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  // --- ACC mobile typography guardrails (Phases 0–3 complete) ---
  {
    files: [
      'apps/mobile/**/*.{ts,tsx}',
      'apps/cockpit/**/*.{ts,tsx}',
      'packages/ui/**/*.{ts,tsx}',
      'packages/scoring-ui/**/*.{ts,tsx}',
    ],
    plugins: {
      'acc-typography': accTypography,
    },
    rules: {
      // Sub-12 is error; only documented allowlist paths may use 8–11px.
      'acc-typography/no-sub-caption-font-size': 'error',
      'acc-typography/prefer-type-scale-token': 'warn',
    },
  },
  {
    // Documented density exceptions — see allowlist.mjs SUB_CAPTION_ALLOWLIST_ENTRIES.
    files: SUB_CAPTION_ALLOWLIST,
    rules: {
      'acc-typography/no-sub-caption-font-size': 'off',
      'acc-typography/prefer-type-scale-token': 'off',
    },
  },
  {
    files: INPUT_COMPONENT_GLOBS,
    plugins: {
      'acc-typography': accTypography,
    },
    rules: {
      'acc-typography/no-small-input-font-size': 'error',
    },
  },
  // Fixture file — lint with: pnpm exec eslint --no-ignore tools/eslint-plugin-acc-typography/__fixtures__/violations.tsx
  {
    files: ['tools/eslint-plugin-acc-typography/__fixtures__/**/*.{ts,tsx}'],
    plugins: {
      'acc-typography': accTypography,
    },
    rules: {
      'acc-typography/no-sub-caption-font-size': 'error',
      'acc-typography/no-small-input-font-size': 'error',
      'acc-typography/prefer-type-scale-token': 'warn',
    },
  },
  prettier,
);
