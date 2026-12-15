// Runs after Claude edits or writes a file, so agent changes arrive already
// formatted and `pnpm format:check` does not fail in CI over whitespace.
// Claude Code sends the details of the edit as JSON on stdin.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import process from 'node:process';

const repoRoot = path.resolve(import.meta.dirname, '../..');

/**
 * The checkout that holds the file. A worktree under .claude/worktrees is a
 * checkout of its own: run from the main one, Prettier would skip it as ignored.
 * Undefined for a file outside this repository, which is not ours to format.
 */
function findCheckout(file) {
  let directory = path.dirname(file);
  for (;;) {
    const fromRoot = path.relative(repoRoot, directory);
    if (fromRoot.startsWith('..') || path.isAbsolute(fromRoot)) return undefined;
    if (existsSync(path.join(directory, 'pnpm-workspace.yaml'))) return directory;
    directory = path.dirname(directory);
  }
}

const file = JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path;
const checkout = file && findCheckout(file);

if (checkout) {
  // Called through Node because the `prettier` command is a .cmd shim on Windows.
  const prettier = createRequire(import.meta.url).resolve('prettier/bin/prettier.cjs');
  const result = spawnSync(process.execPath, [prettier, '--write', '--ignore-unknown', file], {
    cwd: checkout,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  // Claude Code reports a failure and carries on; the edit itself is already saved.
  process.exitCode = result.status ?? 1;
}
