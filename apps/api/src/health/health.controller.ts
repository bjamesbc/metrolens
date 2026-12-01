import { Controller, Get, Header, Inject } from '@nestjs/common';

import { BUILD_INFO, type BuildInfo } from '../build-info.js';

export interface HealthResponse {
  readonly status: 'ok';
  readonly version: string;
  readonly commit: string;
}

@Controller('health')
export class HealthController {
  constructor(@Inject(BUILD_INFO) private readonly buildInfo: BuildInfo) {}

  @Get()
  // A cached response could hide a failed deploy from the smoke check.
  @Header('Cache-Control', 'no-store')
  check(): HealthResponse {
    return { status: 'ok', version: this.buildInfo.version, commit: this.buildInfo.commit };
  }
}
