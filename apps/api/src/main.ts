import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module.js';

const app = await NestFactory.create(AppModule);

// Lets the container platform stop the process cleanly on SIGTERM.
app.enableShutdownHooks();

await app.listen(Number(process.env.PORT ?? 3000));
