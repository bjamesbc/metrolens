import { useQuery } from '@tanstack/react-query';

import { fetchHealth, type HealthResponse } from './health-api';

export function HealthStatus() {
  const healthQuery = useQuery({
    queryKey: ['health'],
    // TanStack Query cancels the request through this signal if the component goes away.
    queryFn: ({ signal }) => fetchHealth(signal),
  });

  if (healthQuery.isPending) {
    // role="status" makes screen readers announce the text without moving focus.
    return <p role="status">Checking the API…</p>;
  }

  if (healthQuery.isError) {
    return (
      <div role="alert">
        <p>The API could not be reached.</p>
        <p>{healthQuery.error.message}</p>
        <button
          type="button"
          onClick={() => {
            void healthQuery.refetch();
          }}
        >
          Try again
        </button>
      </div>
    );
  }

  const health: HealthResponse = healthQuery.data;

  return (
    <div role="status">
      <p>The API is up.</p>
      <dl>
        <dt>Version</dt>
        <dd>{health.version}</dd>
        <dt>Commit</dt>
        <dd>{health.commit}</dd>
      </dl>
    </div>
  );
}
