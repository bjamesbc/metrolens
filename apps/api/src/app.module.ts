import { Module } from '@nestjs/common';

import { BUILD_INFO, readBuildInfo } from './build-info.js';
import { HealthController } from './health/health.controller.js';

@Module({
  controllers: [HealthController],
  providers: [{ provide: BUILD_INFO, useFactory: () => readBuildInfo() }],
})
export class AppModule {}
