// Proves the hook that formats Claude's edits touches only files in this repository.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { test } from 'node:test';

const repoRoot = path.resolve(import.meta.dirname, '..');
const hook = path.join(repoRoot, '.claude/hooks/format-edited-file.mjs');
const unformatted = 'const  a = "b"';

/** Writes a file into a new folder under `parent`, runs the hook on it and returns the outcome. */
function runHook(t, parent, name, content) {
  const folder = mkdtempSync(path.join(parent, 'format-hook-'));
  t.after(() => rmSync(folder, { recursive: true }));
  const file = path.join(folder, name);
  writeFileSync(file, content);
  const input = JSON.stringify({ tool_input: { file_path: file } });
  const { status, stderr } = spawnSync(process.execPath, [hook], { input, encoding: 'utf8' });
  return { status, stderr, text: readFileSync(file, 'utf8') };
}

test('formats a file in the repository', (t) => {
  const { status, text } = runHook(t, import.meta.dirname, 'sample.ts', unformatted);
  assert.equal(status, 0);
  assert.equal(text, "const a = 'b';\n");
});

test('leaves a file outside the repository alone', (t) => {
  const { status, text } = runHook(t, os.tmpdir(), 'sample.ts', unformatted);
  assert.equal(status, 0);
  assert.equal(text, unformatted);
});

test('ignores a file type Prettier does not know', (t) => {
  const { status, text } = runHook(t, import.meta.dirname, 'sample.unknown', unformatted);
  assert.equal(status, 0);
  assert.equal(text, unformatted);
});

test('reports a file it cannot parse, without changing it', (t) => {
  const { status, stderr, text } = runHook(t, import.meta.dirname, 'sample.ts', 'const = ;');
  assert.notEqual(status, 0);
  assert.match(stderr, /SyntaxError/);
  assert.equal(text, 'const = ;');
});
