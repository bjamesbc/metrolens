import assert from 'node:assert/strict';
import { test } from 'node:test';

import { postedRounds, roundMarker } from './rounds.js';

test('a finding title cannot end the hidden comment that records the round', () => {
  const finding = { id: 'r1-1', severity: 'high', path: 'a.ts', line: 1, title: 'a --> b' };
  const outcome = { round: 1, findings: [finding], settled: [], incompleteReason: '' };
  const marker = roundMarker(outcome, 'abc');
  assert.equal(marker.indexOf('-->'), marker.length - 3);
  const [posted] = postedRounds([{ user: { login: 'github-actions[bot]' }, body: marker }]);
  assert.deepEqual(posted.findings, [finding]);
});
