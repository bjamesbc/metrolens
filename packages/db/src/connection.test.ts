import { afterEach, describe, expect, it, vi } from 'vitest';

import { withDatabase } from './connection.js';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('connecting to the database', () => {
  it('refuses a bad address without showing the password', async () => {
    vi.stubEnv('DATABASE_URL', 'postgres://metrolens:se/cret@localhost:5432/metrolens');

    const error: unknown = await withDatabase(() => Promise.resolve()).catch(
      (reason: unknown) => reason,
    );

    expect(String(error)).toContain('DATABASE_URL is not a valid URL');
    expect(String(error)).not.toContain('cret');
  });
});
