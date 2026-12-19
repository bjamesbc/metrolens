import { afterEach, describe, expect, it, vi } from 'vitest';

import { download } from './download.js';

const answering = (status: number) => {
  const fetching = vi.fn<typeof fetch>(() => Promise.resolve(new Response('content', { status })));
  vi.stubGlobal('fetch', fetching);
  return fetching;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('download', () => {
  it('says who is asking, and gives the content', async () => {
    const fetching = answering(200);

    expect((await download('https://example.com/file')).toString()).toBe('content');
    const request = new Request(...(fetching.mock.calls[0] ?? ['']));
    expect(request.method).toBe('GET');
    expect(request.headers.get('User-Agent')).toContain('github.com/bjamesbc/metrolens');
  });

  it('sends a body as JSON', async () => {
    const fetching = answering(200);

    await download('https://example.com/api', { year: '2026' });
    const request = new Request(...(fetching.mock.calls[0] ?? ['']));
    expect(request.method).toBe('POST');
    expect(request.headers.get('Content-Type')).toBe('application/json');
    expect(await request.json()).toEqual({ year: '2026' });
  });

  it('refuses an error page', async () => {
    answering(403);
    await expect(download('https://example.com/file')).rejects.toThrow('answered 403');
  });
});
