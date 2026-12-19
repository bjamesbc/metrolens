// Pins the parts of the workflow that keep the review safe in a public repository.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const read = (file) => readFileSync(path.resolve(import.meta.dirname, file), 'utf8');
const workflow = read('../../.github/workflows/agent-review.yml');
const [reviewJob, postJob] = workflow.split(/^ {2}review:$/m)[1].split(/^ {2}post:$/m);

test('the job that runs the model cannot write', () => {
  assert.match(reviewJob, /contents: read/);
  assert.doesNotMatch(reviewJob, /: write\b/);
});

test('the job that can write does not run the model or hold its token', () => {
  assert.match(postJob, /pull-requests: write/);
  assert.doesNotMatch(postJob, /claude-code-action|CLAUDE_CODE_OAUTH_TOKEN/);
});

test('the review starts after CI, and still runs when the wait fails', () => {
  const [, wait, review] = reviewJob.split(/- name: (?:Wait for CI|Review)$/m);
  assert.match(wait, /gh run watch/);
  assert.match(wait, /continue-on-error: true/);
  assert.match(review, /claude-code-action/);
});

test('pull requests from forks never start a review', () => {
  assert.match(workflow, /^ {2}pull_request:$/m);
  assert.doesNotMatch(workflow, /pull_request_target/);
  assert.match(reviewJob, /head\.repo\.full_name == github\.repository/);
});

test('no API key can take priority over the subscription token', () => {
  assert.doesNotMatch(workflow, /anthropic_api_key|ANTHROPIC_API_KEY/);
});

test('every action is pinned to a commit', () => {
  const actions = [...workflow.matchAll(/^\s+(?:- )?uses: (\S+)/gm)].map((match) => match[1]);
  assert.ok(actions.length > 0);
  for (const action of actions) assert.match(action, /@[0-9a-f]{40}$/);
});

test('the answer schema fits between single quotes on a command line', () => {
  assert.doesNotMatch(read('answer.schema.json'), /'/);
});
