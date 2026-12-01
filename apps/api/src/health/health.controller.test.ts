import type { Server } from 'node:http';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../app.module.js';

// Boots the real application module and calls it over HTTP, so the test covers
// routing and dependency injection, not only the controller method.
describe('GET /health', () => {
  let app: INestApplication<Server>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports that the API is up, with the version and commit it was built from', async () => {
    const response = await request(app.getHttpServer()).get('/health').expect(200);

    expect(response.body).toEqual({
      status: 'ok',
      version: expect.stringMatching(/^\d+\.\d+\.\d+/) as unknown,
      commit: expect.any(String) as unknown,
    });
  });

  it('is never cached, so a deploy check always sees the live build', async () => {
    const response = await request(app.getHttpServer()).get('/health').expect(200);

    expect(response.headers['cache-control']).toBe('no-store');
  });
});
