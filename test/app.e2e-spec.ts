import {
  Body,
  Controller,
  Get,
  INestApplication,
  Post,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { IsString } from 'class-validator';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { Public } from './../src/common/decorators/public.decorator.js';
import { configureApp } from './../src/config/app.setup.js';

class TestPayloadDto {
  @IsString()
  name: string;
}

@Public()
@Controller('test-probe')
class TestProbeController {
  @Post('validate')
  validate(@Body() dto: TestPayloadDto): { received: string } {
    return { received: dto.name };
  }

  @Get('crash')
  crash(): never {
    throw new Error('sensitive internal failure');
  }
}

describe('ClinicCare Core HTTP Pipeline (e2e)', () => {
  let app: INestApplication<App>;

  async function registerAndGetToken(): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Pipeline Tester',
        email: 'pipeline@example.com',
        password: 'StrongPassword123!',
      })
      .expect(201);
    return res.body.data.accessToken as string;
  }

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestProbeController],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('/api (GET) is protected by default and returns 401 without JWT', async () => {
    await request(app.getHttpServer()).get('/api').expect(401);
  });

  it('/api (GET) wraps successful responses and sets x-request-id for authenticated requests', async () => {
    const token = await registerAndGetToken();
    const response = await request(app.getHttpServer())
      .get('/api')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const requestIdHeader = response.headers['x-request-id'];

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(typeof requestIdHeader).toBe('string');
    expect(requestIdHeader.length).toBeGreaterThan(0);

    expect(response.body).toMatchObject({
      success: true,
      statusCode: 200,
      data: 'Hello World!',
      requestId: requestIdHeader,
    });
    expect(typeof response.body.timestamp).toBe('string');
  });

  it('preserves incoming x-request-id header across request and response', async () => {
    const token = await registerAndGetToken();
    const customId = 'req-trace-12345';
    const response = await request(app.getHttpServer())
      .get('/api')
      .set('Authorization', `Bearer ${token}`)
      .set('x-request-id', customId)
      .expect(200);

    expect(response.headers['x-request-id']).toBe(customId);
    expect(response.body.requestId).toBe(customId);
  });

  it('/api/docs-json (GET) exposes OpenAPI document with bearer auth', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);

    expect(response.body.info.title).toBe('ClinicCare API');
    expect(response.body.components.securitySchemes.bearer).toBeDefined();
  });

  it('formats 404 NotFoundException consistently without stack trace', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/does-not-exist')
      .expect(404);

    const requestIdHeader = response.headers['x-request-id'];
    expect(typeof requestIdHeader).toBe('string');
    expect(response.body).toMatchObject({
      statusCode: 404,
      error: 'Not Found',
      path: '/api/does-not-exist',
      requestId: requestIdHeader,
    });
    expect(response.body.message).toBeDefined();
    expect(typeof response.body.timestamp).toBe('string');
    expect(response.body.stack).toBeUndefined();
  });

  it('formats ValidationPipe 400 errors consistently without stack trace', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/test-probe/validate')
      .send({ name: 123, extraField: 'forbidden' })
      .expect(400);

    const requestIdHeader = response.headers['x-request-id'];
    expect(response.body).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      path: '/api/test-probe/validate',
      requestId: requestIdHeader,
    });
    expect(Array.isArray(response.body.message)).toBe(true);
    expect(response.body.stack).toBeUndefined();
  });

  it('sanitizes unhandled 500 errors and never leaks stack traces', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/test-probe/crash')
      .expect(500);

    const requestIdHeader = response.headers['x-request-id'];
    expect(response.body).toEqual({
      statusCode: 500,
      message: 'Internal server error',
      error: 'Internal Server Error',
      path: '/api/test-probe/crash',
      timestamp: expect.any(String),
      requestId: requestIdHeader,
    });
    expect(JSON.stringify(response.body)).not.toContain(
      'sensitive internal failure',
    );
    expect(response.body.stack).toBeUndefined();
  });
});
