import type { INestApplication } from '@nestjs/common';

/** The Vite dev server, so a fresh clone works with no configuration. */
const LOCAL_WEB_ORIGIN = 'http://localhost:5173';

/**
 * Reads the list of websites allowed to call this API from a browser.
 *
 * The value is a comma-separated list of origins (scheme, host and optional
 * port, nothing else). Anything that is not a plain origin is rejected at
 * startup: a typo here should stop the deploy, not silently block the web app
 * or, worse, open the API to every site.
 */
export function parseAllowedOrigins(value: string | undefined): string[] {
  const entries = (value ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');

  if (entries.length === 0) {
    return [LOCAL_WEB_ORIGIN];
  }

  for (const entry of entries) {
    if (entry === '*') {
      throw new Error(
        'CORS_ALLOWED_ORIGINS must list specific origins; a wildcard would let any website call the API.',
      );
    }
    if (!URL.canParse(entry) || new URL(entry).origin !== entry) {
      throw new Error(
        `CORS_ALLOWED_ORIGINS contains "${entry}", which is not an origin such as https://example.com.`,
      );
    }
  }

  return entries;
}

export function configureCors(app: INestApplication, env: NodeJS.ProcessEnv = process.env): void {
  app.enableCors({
    origin: parseAllowedOrigins(env.CORS_ALLOWED_ORIGINS),
    // Read-only API: the browser needs nothing beyond simple requests.
    methods: ['GET'],
  });
}
