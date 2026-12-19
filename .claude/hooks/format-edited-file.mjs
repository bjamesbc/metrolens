// Runs after Claude edits or writes a file, so agent changes arrive already
// formatted and `pnpm format:check` does not fail in CI over whitespace.
// Claude Code sends the details of the edit as JSON on stdin.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import process from 'node:process';

// Set by Claude Code: the folder the session started in.
const projectDir = process.env.CLAUDE_PROJECT_DIR;

const editedFile = JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path;
const checkout = editedFile && findCheckout(editedFile);
if (checkout) {
  // The edit is already saved, so a failure blocks nothing. Claude Code shows Claude the error
  // when the code is 2, which Prettier uses for a file it cannot parse. Any other failure, such
  // as Prettier not being installed, is shown only to the user.
  process.exitCode = formatFile(editedFile, checkout);
}

/**
 * The checkout that holds the file. A worktree under .claude/worktrees is a
 * checkout of its own: run from the main one, Prettier would skip it as ignored.
 * Undefined for a file outside the project, which is not ours to format.
 */
function findCheckout(file) {
  let directory = path.dirname(file);
  while (isInProject(directory)) {
    if (existsSync(path.join(directory, 'pnpm-workspace.yaml'))) return directory;
    directory = path.dirname(directory);
  }
  return undefined;
}

function isInProject(directory) {
  const fromRoot = path.relative(projectDir, directory);
  // On Windows, the path to another drive is absolute and has no leading "..".
  return !path.isAbsolute(fromRoot) && fromRoot.split(path.sep)[0] !== '..';
}

/** Returns Prettier's exit code, or 1 if it could not be started. */
function formatFile(file, cwd) {
  // Called through Node because the `prettier` command is a .cmd shim on Windows.
  const prettier = createRequire(import.meta.url).resolve('prettier/bin/prettier.cjs');
  const { status } = spawnSync(process.execPath, [prettier, '--write', '--ignore-unknown', file], {
    cwd,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  return status ?? 1;
}
