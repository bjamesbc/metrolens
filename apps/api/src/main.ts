import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module.js';
import { configureCors } from './cors.js';

const app = await NestFactory.create(AppModule);

// The web app is served from a different origin, so the browser needs the API
// to say which sites may read its responses.
configureCors(app);

// Lets the container platform stop the process cleanly on SIGTERM.
app.enableShutdownHooks();

await app.listen(Number(process.env.PORT ?? 3000));
