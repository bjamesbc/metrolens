import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildOutcome, commentableLines, statusFor } from './outcome.js';

const files = [{ filename: 'a.ts', patch: '@@ -1,3 +1,3 @@\n one\n-two\n+TWO\n three' }];
const finding = (overrides) => ({
  severity: 'medium',
  path: 'a.ts',
  line: 2,
  title: 'Wrong value.',
  evidence: 'It returns 1.',
  suggestion: 'Return 2.',
  ...overrides,
});
const answer = (overrides) => ({
  summary: 'Summary.',
  findings: [],
  confirmations: [],
  checked: [],
  not_checked: [],
  incomplete_reason: '',
  ...overrides,
});

test('only added and unchanged lines of the new version can take a comment', () => {
  const patch = [
    '@@ -1,3 +1,3 @@',
    ' one',
    '-two',
    '+TWO',
    ' three',
    '@@ -20 +20,2 @@ heading',
    ' twenty',
    '+twenty-one',
    '\\ No newline at end of file',
  ].join('\n');
  assert.deepEqual([...commentableLines(patch)], [1, 2, 3, 20, 21]);
});

test('a file without a patch takes no comments', () => {
  assert.equal(commentableLines(undefined).size, 0);
});

test('numbers findings with the most severe first', () => {
  const { findings } = buildOutcome({
    answer: answer({
      findings: [finding({ severity: 'low' }), finding({ severity: 'high' }), finding({})],
    }),
    round: 2,
    files,
    earlier: [],
  });
  assert.deepEqual(
    findings.map(({ id, severity }) => [id, severity]),
    [
      ['r2-1', 'high'],
      ['r2-2', 'medium'],
      ['r2-3', 'low'],
    ],
  );
});

test('comments on the code only for a blocking finding on a line that allows it', () => {
  const cases = [
    { overrides: {}, inline: true },
    { overrides: { severity: 'low' }, inline: false },
    { overrides: { line: 99 }, inline: false },
    { overrides: { path: 'not-in-the-diff.ts' }, inline: false },
  ];
  for (const { overrides, inline } of cases) {
    const { findings } = buildOutcome({
      answer: answer({ findings: [finding(overrides)] }),
      round: 1,
      files,
      earlier: [],
    });
    assert.equal(findings[0].inline, inline, JSON.stringify(overrides));
  }
});

test('an earlier finding stays open until it is confirmed fixed or withdrawn', () => {
  const earlier = [{ id: 'r1-1', severity: 'high', thread: null }];
  const cases = [
    { confirmations: [], settled: [], blockingCount: 1 },
    { confirmations: [{ id: 'r1-1', result: 'not_fixed' }], settled: [], blockingCount: 1 },
    { confirmations: [{ id: 'r9-9', result: 'fixed' }], settled: [], blockingCount: 1 },
    { confirmations: [{ id: 'r1-1', result: 'fixed' }], settled: ['r1-1'], blockingCount: 0 },
    { confirmations: [{ id: 'r1-1', result: 'withdrawn' }], settled: ['r1-1'], blockingCount: 0 },
  ];
  for (const { confirmations, settled, blockingCount } of cases) {
    const outcome = buildOutcome({ answer: answer({ confirmations }), round: 2, files, earlier });
    assert.deepEqual(outcome.settled, settled);
    assert.equal(outcome.blockingCount, blockingCount, JSON.stringify(confirmations));
  }
});

test('low findings do not fail the status', () => {
  const outcome = buildOutcome({
    answer: answer({ findings: [finding({ severity: 'low' })] }),
    round: 1,
    files,
    earlier: [],
  });
  assert.equal(statusFor(outcome).state, 'success');
});

test('an incomplete review fails the status even without findings', () => {
  const outcome = buildOutcome({
    answer: answer({ incomplete_reason: 'The diff was too large.' }),
    round: 1,
    files,
    earlier: [],
  });
  assert.equal(statusFor(outcome).state, 'failure');
});
