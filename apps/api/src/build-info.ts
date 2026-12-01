import { readFileSync } from 'node:fs';

/** Identifies the exact build that is running, so a deploy can be verified. */
export interface BuildInfo {
  readonly version: string;
  readonly commit: string;
}

/** Injection token: BuildInfo is an interface, which does not exist at runtime. */
export const BUILD_INFO = Symbol('BUILD_INFO');

export function readBuildInfo(env: NodeJS.ProcessEnv = process.env): BuildInfo {
  // package.json sits one level above this file in both src/ and dist/.
  const manifest = JSON.parse(
    readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
  ) as { version: string };

  return {
    version: manifest.version,
    // Set by the image build. Local runs have no commit to report.
    commit: env.GIT_COMMIT ?? 'unknown',
  };
}
