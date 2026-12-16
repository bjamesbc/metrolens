import assert from 'node:assert/strict';
import { test } from 'node:test';

import { withoutMentions } from './format.js';
import { postedRounds, roundMarker } from './rounds.js';

test('text from the model cannot mention a GitHub account', () => {
  assert.equal(withoutMentions('Ask @octocat.'), 'Ask @​octocat.');
});

test('code keeps its "@", so a suggestion can be copied', () => {
  const markdown = 'Use `@types/node`:\n```ts\n@Injectable()\n```\nthen stop.';
  assert.equal(withoutMentions(markdown), markdown);
});

test('a finding title cannot end the hidden comment that records the round', () => {
  const state = {
    round: 1,
    head: 'abc',
    findings: [{ id: 'r1-1', title: 'a --> b' }],
    settled: [],
  };
  const marker = roundMarker(state);
  assert.equal(marker.indexOf('-->'), marker.length - 3);
  const [posted] = postedRounds([{ user: { login: 'github-actions[bot]' }, body: marker }]);
  assert.equal(posted.findings[0].title, 'a --> b');
});
