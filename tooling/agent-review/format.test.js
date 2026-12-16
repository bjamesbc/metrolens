import assert from 'node:assert/strict';
import { test } from 'node:test';

import { withoutMentions } from './format.js';

test('text from the model cannot mention a GitHub account', () => {
  assert.equal(withoutMentions('Ask @octocat.'), 'Ask @​octocat.');
});

test('code keeps its "@", so a suggestion can be copied', () => {
  const markdown = 'Use `@types/node`:\n```ts\n@Injectable()\n```\nthen stop.';
  assert.equal(withoutMentions(markdown), markdown);
});
