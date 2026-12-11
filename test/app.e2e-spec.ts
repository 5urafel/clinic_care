import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/config/app.setup.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  it('/api (GET) should return Hello World! with security headers', async () => {
    const response = await request(app.getHttpServer()).get('/api').expect(200);
    expect(response.text).toBe('Hello World!');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });

  it('/api/docs-json (GET) should expose OpenAPI document with bearer auth', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);
    expect(response.body.info.title).toBe('ClinicCare API');
    expect(response.body.components.securitySchemes.bearer).toBeDefined();
  });

  afterEach(async () => {
    await app.close();
  });
});
