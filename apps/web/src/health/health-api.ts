/**
 * What `GET /health` returns. Same name and shape as `HealthResponse` in apps/api.
 */
export interface HealthResponse {
  /** Always `'ok'`: if the API cannot answer, the request fails instead. */
  readonly status: 'ok';
  /** Version of the API package, from its package.json. */
  readonly version: string;
  /** Git commit the running API was built from, or `'unknown'` for a local run. */
  readonly commit: string;
}

/**
 * Base URL of the API. Set `VITE_API_URL` at build time for a deployed site;
 * without it the app talks to an API running locally.
 */
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

/**
 * Asks the API whether it is up and which build is running.
 *
 * @param signal - Cancels the request when aborted. TanStack Query supplies
 *   one and aborts it if the component that asked goes away.
 * @throws {Error} If the API answers with a non-2xx status, or with a body
 *   that is not a {@link HealthResponse}.
 * @throws {TypeError} If the request never reaches the API, for example when
 *   it is not running. This comes from `fetch` itself.
 */
export async function fetchHealth(signal: AbortSignal): Promise<HealthResponse> {
  const response = await fetch(`${API_URL}/health`, { signal });
  if (!response.ok) {
    throw new Error(`The API answered with status ${String(response.status)}.`);
  }

  // The response comes from another process, so check its shape before trusting the type.
  const body: unknown = await response.json();
  if (!isHealthResponse(body)) {
    throw new Error('The API answered, but not in the expected format.');
  }
  return body;
}

/**
 * Checks at runtime that a value has the shape of a {@link HealthResponse}.
 *
 * TypeScript types disappear when the code runs, so data arriving over the
 * network has to be inspected before it can be treated as a known type.
 *
 * @param value - Anything, typically a parsed JSON body.
 * @returns `true` if every field is present with the right type. TypeScript
 *   then narrows `value` to `HealthResponse` in the calling code.
 */
function isHealthResponse(value: unknown): value is HealthResponse {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  // The property names come from HealthResponse, so a typo here fails to compile. The
  // values stay unknown, because checking them is this function's whole job.
  const candidate = value as Partial<Record<keyof HealthResponse, unknown>>;
  return (
    candidate.status === 'ok' &&
    typeof candidate.version === 'string' &&
    typeof candidate.commit === 'string'
  );
}
