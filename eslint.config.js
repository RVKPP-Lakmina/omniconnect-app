import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import unusedImports from 'eslint-plugin-unused-imports';

// Prettier owns line wrapping and indentation. ESLint only enforces the blank-line spacing
// that Prettier cannot: breathing room around returns, blocks and declaration groups.
export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    // Node scripts and config files run outside the browser/Deno.
    files: ['scripts/**/*.mjs', '*.config.{js,ts}'],
    languageOptions: { globals: { console: 'readonly', process: 'readonly' } },
  },
  {
    // React Hooks rules for the browser app only.
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
  {
    files: ['**/*.{ts,tsx,js,mjs}'],
    plugins: { 'unused-imports': unusedImports },
    rules: {
      'padding-line-between-statements': [
        'error',
        // Blank line before every return.
        { blankLine: 'always', prev: '*', next: 'return' },
        // Blank line before and after control-flow blocks.
        { blankLine: 'always', prev: '*', next: ['if', 'for', 'while', 'try', 'switch', 'throw'] },
        { blankLine: 'always', prev: ['if', 'for', 'while', 'try', 'switch'], next: '*' },
        // Declarations stay grouped, then a blank line before the next kind of statement.
        { blankLine: 'always', prev: ['const', 'let', 'var'], next: '*' },
        { blankLine: 'any', prev: ['const', 'let', 'var'], next: ['const', 'let', 'var'] },
        // Imports stay grouped, then a blank line.
        { blankLine: 'always', prev: 'import', next: '*' },
        { blankLine: 'any', prev: 'import', next: 'import' },
      ],
      '@typescript-eslint/no-explicit-any': 'off',
      // Unused imports are a hard error (red) and are removed automatically by `eslint --fix`.
      'unused-imports/no-unused-imports': 'error',
      // Other unused variables stay warnings. The base rule is off so imports are not reported twice.
      '@typescript-eslint/no-unused-vars': 'off',
      'unused-imports/no-unused-vars': [
        'warn',
        { vars: 'all', args: 'after-used', argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
);
