import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { UserRole } from './../src/common/enums/user-role.enum.js';
import type { AppConfig } from './../src/config/app.config.js';
import { configureApp } from './../src/config/app.setup.js';

describe('AuthController (e2e)', () => {
  let app: INestApplication<App>;
  let jwtService: JwtService;
  let configService: ConfigService;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    jwtService = app.get(JwtService);
    configService = app.get(ConfigService);
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST /api/auth/register creates PATIENT, rejects role field, and returns JWT', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Attacker',
        email: 'attacker@example.com',
        password: 'StrongPassword123!',
        role: UserRole.ADMIN,
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Short Pass',
        email: 'bad-email',
        password: 'short',
      })
      .expect(400);

    const registerRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Maria Patient',
        email: 'Maria@Example.com',
        password: 'StrongPassword123!',
      })
      .expect(201);

    expect(registerRes.body.success).toBe(true);
    expect(registerRes.body.data.user).toMatchObject({
      name: 'Maria Patient',
      email: 'maria@example.com',
      role: UserRole.PATIENT,
    });
    expect(registerRes.body.data.user.passwordHash).toBeUndefined();
    expect(typeof registerRes.body.data.accessToken).toBe('string');

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Maria Duplicate',
        email: 'maria@example.com',
        password: 'StrongPassword123!',
      })
      .expect(409);
  });

  it('POST /api/auth/login prevents user enumeration and returns JWT on valid credentials', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Liam Patient',
        email: 'liam@example.com',
        password: 'StrongPassword123!',
      })
      .expect(201);

    const wrongEmailRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'unknown@example.com',
        password: 'StrongPassword123!',
      })
      .expect(401);

    const wrongPasswordRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'liam@example.com',
        password: 'WrongPassword123!',
      })
      .expect(401);

    expect(wrongEmailRes.body.message).toBe('Invalid email or password');
    expect(wrongPasswordRes.body.message).toBe('Invalid email or password');

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'liam@example.com',
        password: 'StrongPassword123!',
      })
      .expect(200);

    expect(loginRes.body.data.user.email).toBe('liam@example.com');
    expect(loginRes.body.data.user.passwordHash).toBeUndefined();
    expect(typeof loginRes.body.data.accessToken).toBe('string');
  });

  it('POST /api/auth/login returns 429 after 5 requests in one minute', async () => {
    const loginPayload = {
      email: 'limited@example.com',
      password: 'WrongPassword123!',
    };

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send(loginPayload)
        .expect(401);
    }

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send(loginPayload)
      .expect(429);
  });

  it('POST /api/auth/register returns 429 after 30 requests in one minute', async () => {
    const invalidPayload = {
      name: 'A',
      email: 'invalid-email',
      password: 'short',
    };

    for (let attempt = 0; attempt < 30; attempt += 1) {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send(invalidPayload)
        .expect(400);
    }

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send(invalidPayload)
      .expect(429);
  });

  it('GET /api/auth/me requires valid JWT and returns current user profile', async () => {
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token')
      .expect(401);

    const appConfig = configService.get<AppConfig>('app', { infer: true });
    const expiredToken = await jwtService.signAsync(
      {
        sub: '00000000-0000-4000-8000-000000000000',
        email: 'expired@example.com',
        role: UserRole.PATIENT,
      },
      { secret: appConfig?.jwtSecret, expiresIn: -10 },
    );

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`)
      .expect(401);

    const registerRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Noah Patient',
        email: 'noah@example.com',
        password: 'StrongPassword123!',
      })
      .expect(201);

    const meRes = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${registerRes.body.data.accessToken}`)
      .expect(200);

    expect(meRes.body.success).toBe(true);
    expect(meRes.body.data).toMatchObject({
      id: registerRes.body.data.user.id,
      name: 'Noah Patient',
      email: 'noah@example.com',
      role: UserRole.PATIENT,
    });
    expect(meRes.body.data.passwordHash).toBeUndefined();
  });
});
