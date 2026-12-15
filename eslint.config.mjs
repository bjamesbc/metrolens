import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/**
 * packages/core is the framework-free centre of the system. Everything listed
 * here belongs in an adapter (apps/*, packages/db), which implements a port
 * that core defines. See CLAUDE.md, "Architecture rules".
 */
const CORE_FORBIDDEN_IMPORTS = [
  { group: ['@nestjs/*'], message: 'NestJS belongs in apps/api.' },
  {
    group: ['drizzle-orm', 'drizzle-orm/*', 'pg'],
    message: 'Database access belongs in packages/db.',
  },
  { group: ['@anthropic-ai/*'], message: 'The Anthropic SDK belongs in the agent adapter.' },
  { group: ['@modelcontextprotocol/*'], message: 'The MCP SDK belongs in the MCP adapters.' },
  {
    group: ['react', 'react-dom', 'react/*', 'react-dom/*'],
    message: 'UI code belongs in apps/web or packages/ui.',
  },
];

export default defineConfig(
  globalIgnores([
    '**/dist/**',
    '**/node_modules/**',
    '**/.turbo/**',
    '**/coverage/**',
    // Other checkouts of this repository, each linted on its own branch.
    '.claude/worktrees/**',
  ]),

  js.configs.recommended,

  {
    files: ['**/*.ts', '**/*.tsx'],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      // Type-aware rules read each package's own tsconfig.json.
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },

  {
    // Config files sit outside every tsconfig, so they get the non-type-aware rules only.
    files: ['**/*.config.ts'],
    extends: [tseslint.configs.disableTypeChecked],
  },

  {
    files: ['packages/core/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: CORE_FORBIDDEN_IMPORTS }],
    },
  },

  {
    files: ['apps/api/**/*.ts'],
    rules: {
      // A NestJS module is an empty class whose meaning is in its decorator.
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
    },
  },

  {
    files: ['apps/web/**/*.{ts,tsx}'],
    extends: [
      // Catches misuse of hooks, such as calling one conditionally.
      reactHooks.configs.flat.recommended,
      // Accessibility is a requirement (WCAG 2.2 AA), so check the markup on every lint run.
      jsxA11y.flatConfigs.recommended,
    ],
  },

  // Last, so it can switch off any rule that would fight Prettier over formatting.
  prettier,
);
