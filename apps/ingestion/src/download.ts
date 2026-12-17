/** Publishers may block a program that does not say who runs it. The link lets them contact us. */
const USER_AGENT = 'MetroLens (+https://github.com/bjamesbc/metrolens)';

const TIMEOUT_MS = 60_000;

/**
 * Downloads a file into memory.
 *
 * @throws Error if the server refuses, or does not finish within a minute.
 */
export async function download(url: string): Promise<Buffer> {
  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${url} answered ${String(response.status)}.`);
  return Buffer.from(await response.arrayBuffer());
}
