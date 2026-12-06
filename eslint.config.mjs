import { defineConfig } from 'eslint/config'
import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import importX from 'eslint-plugin-import-x'
import globals from 'globals'
import confusingBrowserGlobals from 'confusing-browser-globals'
import { createRequire } from 'node:module'

// eslint-plugin-react's `version: 'detect'` calls context.getFilename(),
// which ESLint 10 removed, so read the installed version directly.
const reactVersion = createRequire(import.meta.url)('react/package.json').version

// Rules carried over from eslint-config-react-app, which has no flat-config
// (ESLint 9+) release. Stylistic rules it set are left to Prettier, and the
// flowtype / webpack-specific ones are dropped (no Flow, no webpack here).
const reactAppRules = {
  'array-callback-return': 'warn',
  'default-case': ['warn', { commentPattern: '^no default$' }],
  eqeqeq: ['warn', 'smart'],
  'no-array-constructor': 'warn',
  'no-caller': 'warn',
  'no-cond-assign': ['warn', 'except-parens'],
  'no-eval': 'warn',
  'no-extend-native': 'warn',
  'no-extra-bind': 'warn',
  'no-extra-label': 'warn',
  'no-implied-eval': 'warn',
  'no-iterator': 'warn',
  'no-label-var': 'warn',
  'no-labels': ['warn', { allowLoop: true, allowSwitch: false }],
  'no-lone-blocks': 'warn',
  'no-loop-func': 'warn',
  'no-multi-str': 'warn',
  'no-new-func': 'warn',
  'no-object-constructor': 'warn',
  'no-new-wrappers': 'warn',
  'no-octal-escape': 'warn',
  'no-restricted-syntax': ['warn', 'WithStatement'],
  'no-script-url': 'warn',
  'no-self-compare': 'warn',
  'no-sequences': 'warn',
  'no-template-curly-in-string': 'warn',
  'no-throw-literal': 'warn',
  'no-restricted-globals': ['error', ...confusingBrowserGlobals],
  'no-unused-expressions': [
    'error',
    { allowShortCircuit: true, allowTernary: true, allowTaggedTemplates: true },
  ],
  'no-use-before-define': [
    'warn',
    { functions: false, classes: false, variables: false },
  ],
  'no-useless-computed-key': 'warn',
  'no-useless-concat': 'warn',
  'no-useless-constructor': 'warn',
  'no-useless-rename': 'warn',
  strict: ['warn', 'never'],

  'import-x/first': 'error',
  'import-x/no-amd': 'error',
  'import-x/no-anonymous-default-export': 'warn',

  'react/forbid-foreign-prop-types': ['warn', { allowInPropTypes: true }],
  'react/jsx-no-comment-textnodes': 'warn',
  'react/jsx-no-duplicate-props': 'warn',
  'react/jsx-no-target-blank': 'warn',
  'react/jsx-no-undef': 'error',
  'react/jsx-pascal-case': ['warn', { allowAllCaps: true, ignore: [] }],
  'react/no-danger-with-children': 'warn',
  'react/no-direct-mutation-state': 'warn',
  'react/no-is-mounted': 'warn',
  'react/no-typos': 'error',
  'react/require-render-return': 'error',
  'react/style-prop-object': 'warn',
  'react/jsx-uses-vars': 'warn',

  'react-hooks/rules-of-hooks': 'error',
  'react-hooks/exhaustive-deps': 'warn',
}

// eslint-config-react-app's TypeScript overrides
const reactAppTsRules = {
  'default-case': 'off',
  '@typescript-eslint/consistent-type-assertions': 'warn',
  'no-array-constructor': 'off',
  '@typescript-eslint/no-array-constructor': 'warn',
  '@typescript-eslint/no-redeclare': 'warn',
  'no-use-before-define': 'off',
  '@typescript-eslint/no-use-before-define': [
    'warn',
    { functions: false, classes: false, variables: false, typedefs: false },
  ],
  'no-unused-expressions': 'off',
  '@typescript-eslint/no-unused-expressions': [
    'error',
    { allowShortCircuit: true, allowTernary: true, allowTaggedTemplates: true },
  ],
  'no-useless-constructor': 'off',
  '@typescript-eslint/no-useless-constructor': 'warn',
}

export default defineConfig([
  {
    // was .eslintignore + ignorePatterns
    ignores: ['build/', 'dist/', 'src/stories/', '**/*.html', 'env.d.ts'],
  },
  {
    files: ['**/*.{js,jsx,mjs,ts,tsx}'],
    plugins: {
      react,
      'react-hooks': reactHooks,
      'import-x': importX,
    },
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser, ...globals.node, JSX: 'readonly' },
    },
    settings: { react: { version: reactVersion } },
    rules: reactAppRules,
  },
  js.configs.recommended,
  jsxA11y.flatConfigs.recommended,
  react.configs.flat['jsx-runtime'],
  tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    rules: reactAppTsRules,
  },
  {
    // ESLint 8 didn't report these; most point at rules this repo turns off
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    rules: {
      // typescript-eslint v8 applies this to JS files too; keep react-app's options
      '@typescript-eslint/no-unused-expressions': [
        'error',
        { allowShortCircuit: true, allowTernary: true, allowTaggedTemplates: true },
      ],
      // added to eslint:recommended in ESLint 9/10; warn until the existing
      // findings are reviewed, rather than failing the build on them
      'no-constant-binary-expression': 'warn',
      'no-useless-assignment': 'warn',
      'preserve-caught-error': 'warn',
      // from the previous .eslintrc
      'jsx-a11y/media-has-caption': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/no-empty-function': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      // ban-types was split into these three in typescript-eslint v8
      '@typescript-eslint/no-empty-object-type': 'off',
      '@typescript-eslint/no-unsafe-function-type': 'off',
      '@typescript-eslint/no-wrapper-object-types': 'off',
      // was in typescript-eslint v5's recommended set as a warning
      '@typescript-eslint/no-non-null-assertion': 'warn',
    },
  },
])
