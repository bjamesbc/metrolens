import type { ToolContract } from '@metrolens/core';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { ToolQueryPipe } from './tool-query.pipe.js';

// Has the argument types that get_metric_series lacks and later tools need.
const contract: ToolContract<{ metros: string[]; limit: number }> = {
  name: 'example',
  title: 'Example',
  description: 'Example.',
  input: z.strictObject({
    metros: z.array(z.string()).max(2),
    limit: z.int().max(50).default(10),
  }),
  output: z.unknown(),
};
const pipe = new ToolQueryPipe(contract);

describe('ToolQueryPipe', () => {
  it('reads a number from text', () => {
    expect(pipe.transform({ metros: ['38060', '12420'], limit: '5' })).toEqual({
      metros: ['38060', '12420'],
      limit: 5,
    });
  });

  it('reads a list that has one item, and keeps a code that looks like a number as text', () => {
    expect(pipe.transform({ metros: '38060' })).toEqual({ metros: ['38060'], limit: 10 });
  });

  it.each(['', 'ten', '5.5', '51'])('refuses "%s" as a whole number up to 50', (limit) => {
    expect(() => pipe.transform({ metros: '38060', limit })).toThrow('not valid');
  });
});
