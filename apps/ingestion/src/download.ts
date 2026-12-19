/** Publishers may block a program that does not say who runs it. The link lets them contact us. */
const USER_AGENT = 'MetroLens (+https://github.com/bjamesbc/metrolens)';

const TIMEOUT_MS = 60_000;

/**
 * Downloads a file into memory. With a body, it sends that as JSON, for an API that expects one.
 *
 * @throws Error if the server refuses, or does not finish within a minute.
 */
export async function download(url: string, body?: object): Promise<Buffer> {
  const response = await fetch(url, {
    ...(body && { method: 'POST', body: JSON.stringify(body) }),
    headers: { 'User-Agent': USER_AGENT, ...(body && { 'Content-Type': 'application/json' }) },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${url} answered ${String(response.status)}.`);
  return Buffer.from(await response.arrayBuffer());
}
