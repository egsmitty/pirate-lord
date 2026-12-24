import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/** The package boundaries from SPEC.md. Crossing one fails `npm run verify`. */
const forbid = (files, patterns, rules = {}) => ({
  files,
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: patterns.map(([regex, message]) => ({ regex, message: `Boundary: ${message}` })),
      },
    ],
    ...rules,
  },
});

const reachAcross = ['^(\\.\\./)+(engine|bots|server|client)/', 'import the package by its name.'];
const noReact = ['^react', 'React belongs in the client.'];
const noNode = ['^(node:|ws$|better-sqlite3$|zod$)', 'Node code belongs in the server.'];

/** Rules and bots must replay exactly, so time and chance have to be handed to them. */
const deterministic = {
  'no-restricted-globals': [
    'error',
    ...['window', 'document', 'globalThis', 'localStorage', 'fetch', 'performance', 'crypto'],
    ...['Date', 'setTimeout', 'setInterval', 'queueMicrotask'],
  ],
  'no-restricted-properties': [
    'error',
    { object: 'Math', property: 'random', message: 'Use the seeded generator.' },
  ],
};

export default tseslint.config(
  { ignores: ['**/dist', 'node_modules', '.cache', 'data', 'test-results', 'playwright-report'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    files: ['packages/client/src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'error' },
  },
  {
    files: ['scripts/**', '*.config.*'],
    languageOptions: {
      globals: Object.fromEntries(
        ['process', 'console', 'setTimeout', 'fetch', 'URL', 'document', 'window'].map((name) => [
          name,
          'readonly',
        ]),
      ),
    },
  },
  forbid(
    ['packages/engine/src/**'],
    [reachAcross, noReact, noNode, ['^@pirate/', 'the engine depends on nothing.']],
    deterministic,
  ),
  forbid(
    ['packages/bots/src/**'],
    [reachAcross, noReact, noNode, ['^@pirate/(server|client)', 'bots know only the engine.']],
    deterministic,
  ),
  forbid(
    ['packages/server/src/**'],
    [reachAcross, noReact, ['^@pirate/client', 'the server never needs the client.']],
  ),
  forbid(
    ['packages/client/src/**'],
    [
      reachAcross,
      noNode,
      ['^@pirate/bots$', 'only @pirate/bots/characters is for the client.'],
      ['^@pirate/server(?!/protocol$)', 'only @pirate/server/protocol is for the client.'],
    ],
  ),
  {
    // The client shows what the server decided; it must never run the rules itself.
    files: ['packages/client/src/**'],
    ignores: ['packages/client/src/dev/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'ImportDeclaration[source.value="@pirate/engine"] ImportSpecifier[imported.name=/^(applyAction|createGame|legalPlays|winnerIndex|viewFor)$/]',
          message: 'Boundary: the client never decides a rule. Ask the server.',
        },
      ],
    },
  },
);
