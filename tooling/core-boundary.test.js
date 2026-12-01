// Proves the architecture rule is enforced by tooling, not by convention:
// code in packages/core may not import a framework. If someone weakens or
// removes the rule in eslint.config.mjs, this test fails.
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';

import { ESLint } from 'eslint';

const repoRoot = path.resolve(import.meta.dirname, '..');
// A real file, so the type-aware parser can find it in core's tsconfig. Only
// its path matters here: the source text is supplied by each test.
const fileInCore = path.join(repoRoot, 'packages/core/src/index.ts');

const eslint = new ESLint({ cwd: repoRoot });

async function restrictedImportErrors(source) {
  const [result] = await eslint.lintText(source, { filePath: fileInCore });
  return result.messages.filter((message) => message.ruleId === 'no-restricted-imports');
}

const forbidden = [
  '@nestjs/common',
  'drizzle-orm',
  'drizzle-orm/pg-core',
  'pg',
  '@anthropic-ai/sdk',
  '@modelcontextprotocol/sdk',
  'react',
];

for (const specifier of forbidden) {
  test(`core may not import ${specifier}`, async () => {
    const errors = await restrictedImportErrors(`import '${specifier}';\n`);
    assert.equal(errors.length, 1, `expected one no-restricted-imports error for ${specifier}`);
    assert.equal(errors[0].severity, 2, 'the rule must be an error, not a warning');
  });
}

test('core may import zod and its own modules', async () => {
  const errors = await restrictedImportErrors(`import 'zod';\nimport './domain/frequency.js';\n`);
  assert.deepEqual(errors, []);
});
