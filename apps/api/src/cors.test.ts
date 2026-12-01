import type { Server } from 'node:http';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from './app.module.js';
import { configureCors, parseAllowedOrigins } from './cors.js';

describe('parseAllowedOrigins', () => {
  it('defaults to the local web dev server when nothing is configured', () => {
    expect(parseAllowedOrigins(undefined)).toEqual(['http://localhost:5173']);
    expect(parseAllowedOrigins('  ')).toEqual(['http://localhost:5173']);
  });

  it('reads a comma-separated list and ignores surrounding spaces', () => {
    expect(parseAllowedOrigins('https://a.example, https://b.example')).toEqual([
      'https://a.example',
      'https://b.example',
    ]);
  });

  it('rejects a wildcard, which would let any website call the API', () => {
    expect(() => parseAllowedOrigins('*')).toThrow(/wildcard/i);
  });

  it('rejects values that are not origins, such as a URL with a path', () => {
    expect(() => parseAllowedOrigins('https://a.example/app')).toThrow(/origin/i);
    expect(() => parseAllowedOrigins('a.example')).toThrow(/origin/i);
  });
});

describe('CORS', () => {
  const webOrigin = 'https://web.example';
  let app: INestApplication<Server>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureCors(app, { CORS_ALLOWED_ORIGINS: webOrigin });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('lets the configured web origin read responses', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .set('Origin', webOrigin)
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBe(webOrigin);
  });

  it('gives any other website no permission', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .set('Origin', 'https://other.example')
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('answers the browser preflight request for the configured origin', async () => {
    const response = await request(app.getHttpServer())
      .options('/health')
      .set('Origin', webOrigin)
      .set('Access-Control-Request-Method', 'GET')
      .expect(204);

    expect(response.headers['access-control-allow-origin']).toBe(webOrigin);
  });
});
