// Run by .github/workflows/agent-review.yml: `node cli.js prepare` or `node cli.js post`.
// All input comes from environment variables, so nothing from a pull request or
// from the model is ever part of a command. Uses no packages: nothing is installed.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

import { post, prepare } from './commands.js';
import { createGitHub } from './github.js';

const { env } = process;
const github = createGitHub(env.GITHUB_REPOSITORY, env.PR_NUMBER);
const shared = { head: env.HEAD_SHA, maxRounds: Number(env.MAX_ROUNDS) };

const command = process.argv[2];
if (command === 'prepare') {
  const { skip, context } = prepare(github, shared);
  mkdirSync(path.dirname(env.CONTEXT_FILE), { recursive: true });
  writeFileSync(env.CONTEXT_FILE, JSON.stringify(context, null, 2));
  appendFileSync(env.GITHUB_OUTPUT, `skip=${skip}\nschema=${readSchema()}\n`);
} else if (command === 'post') {
  post(github, {
    ...shared,
    skip: env.SKIP,
    answerJson: env.ANSWER,
    model: env.MODEL,
    runUrl: env.RUN_URL,
  });
} else {
  throw new Error(`Unknown command: ${command}. Use "prepare" or "post".`);
}

/** The schema on one line, because a step output and a command-line argument both need that. */
function readSchema() {
  const file = path.join(import.meta.dirname, 'answer.schema.json');
  return JSON.stringify(JSON.parse(readFileSync(file, 'utf8')));
}
