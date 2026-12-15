// Proves the hook formats what Claude edits in the project, worktrees included,
// and leaves everything else alone. Each test builds its own project in the
// system's temporary folder, so nothing is written to this repository.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { test } from 'node:test';

const hook = path.resolve(import.meta.dirname, '../.claude/hooks/format-edited-file.mjs');
const unformatted = 'const  a = 1';
const formatted = 'const a = 1;\n';

/** Creates a folder the hook recognises as a checkout: it holds pnpm-workspace.yaml. */
function createCheckout(folder) {
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, 'pnpm-workspace.yaml'), '');
  return folder;
}

function createTempFolder(t) {
  const folder = mkdtempSync(path.join(os.tmpdir(), 'format-hook-'));
  t.after(() => rmSync(folder, { recursive: true }));
  return folder;
}

/** Writes a file, runs the hook as Claude Code would after an edit, and returns the outcome. */
function editFile({ project, folder = project, name = 'sample.ts', content = unformatted }) {
  const file = path.join(folder, name);
  writeFileSync(file, content);
  const { status, stderr } = spawnSync(process.execPath, [hook], {
    input: JSON.stringify({ tool_input: { file_path: file } }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: project },
    encoding: 'utf8',
  });
  return { status, stderr, text: readFileSync(file, 'utf8') };
}

test('formats a file in the project', (t) => {
  const project = createCheckout(createTempFolder(t));
  const { status, text } = editFile({ project });
  assert.equal(status, 0);
  assert.equal(text, formatted);
});

test('formats a file in a worktree, which Git ignores in the main checkout', (t) => {
  const project = createCheckout(createTempFolder(t));
  writeFileSync(path.join(project, '.gitignore'), '.claude/worktrees/\n');
  const worktree = createCheckout(path.join(project, '.claude/worktrees/task'));
  const { status, text } = editFile({ project, folder: worktree });
  assert.equal(status, 0);
  assert.equal(text, formatted);
});

test('leaves a file in another project alone', (t) => {
  const parent = createTempFolder(t);
  const project = createCheckout(path.join(parent, 'ours'));
  const other = createCheckout(path.join(parent, 'other'));
  const { status, text } = editFile({ project, folder: other });
  assert.equal(status, 0);
  assert.equal(text, unformatted);
});

test('ignores a file type Prettier does not know', (t) => {
  const project = createCheckout(createTempFolder(t));
  const { status, text } = editFile({ project, name: 'sample.unknown' });
  assert.equal(status, 0);
  assert.equal(text, unformatted);
});

test('shows Claude the error for a file it cannot parse, without changing it', (t) => {
  const project = createCheckout(createTempFolder(t));
  const { status, stderr, text } = editFile({ project, content: 'const = ;' });
  // Claude Code passes stderr on to Claude only for exit code 2.
  assert.equal(status, 2);
  assert.match(stderr, /SyntaxError/);
  assert.equal(text, 'const = ;');
});
