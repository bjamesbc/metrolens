import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HealthStatus } from './HealthStatus';

function renderHealthStatus() {
  // A fresh client per test, with retries off so a failure shows immediately.
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <HealthStatus />
    </QueryClientProvider>,
  );
}

function stubFetch(response: Response | Error) {
  const fetchMock = vi.fn<typeof fetch>(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('HealthStatus', () => {
  it('shows the version and commit once the API answers', async () => {
    const fetchMock = stubFetch(
      Response.json({ status: 'ok', version: '1.2.3', commit: 'abc1234' }),
    );

    renderHealthStatus();

    expect(screen.getByRole('status')).toHaveTextContent('Checking the API');
    expect(await screen.findByText('The API is up.')).toBeInTheDocument();
    expect(screen.getByText('1.2.3')).toBeInTheDocument();
    expect(screen.getByText('abc1234')).toBeInTheDocument();
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://localhost:3000/health');
  });

  it('tells the user when the API cannot be reached, and offers a retry', async () => {
    stubFetch(new TypeError('Failed to fetch'));

    renderHealthStatus();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The API could not be reached.');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('treats an unexpected response shape as an error instead of rendering it', async () => {
    stubFetch(Response.json({ status: 'ok' }));

    renderHealthStatus();

    expect(await screen.findByRole('alert')).toHaveTextContent('not in the expected format');
  });
});
