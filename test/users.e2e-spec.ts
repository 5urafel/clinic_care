import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { UserRole } from './../src/common/enums/user-role.enum.js';
import type { AppConfig } from './../src/config/app.config.js';
import { configureApp } from './../src/config/app.setup.js';

describe('UsersController & RBAC (e2e)', () => {
  let app: INestApplication<App>;
  let adminToken: string;
  let adminId: string;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    const configService = app.get(ConfigService);
    const appConfig = configService.get<AppConfig>('app', { infer: true });

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: appConfig!.admin.email,
        password: appConfig!.admin.password,
      })
      .expect(200);

    adminToken = loginRes.body.data.accessToken as string;
    adminId = loginRes.body.data.user.id as string;
  });

  afterEach(async () => {
    await app.close();
  });

  it('rejects unauthenticated requests to /api/users routes with 401', async () => {
    await request(app.getHttpServer()).get('/api/users').expect(401);
    await request(app.getHttpServer())
      .post('/api/users')
      .send({
        name: 'Unauth User',
        email: 'unauth@clinic.org',
        password: 'Password123!',
      })
      .expect(401);
    await request(app.getHttpServer()).get(`/api/users/${adminId}`).expect(401);
  });

  it('allows ADMIN to list, create, and fetch users without passwordHash', async () => {
    const listRes = await request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(listRes.body.success).toBe(true);
    expect(Array.isArray(listRes.body.data)).toBe(true);
    const admin = listRes.body.data.find(
      (u: { role: string }) => u.role === UserRole.ADMIN,
    );
    expect(admin).toBeDefined();
    expect(admin.passwordHash).toBeUndefined();

    const createRes = await request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dr. Alice',
        email: 'Alice@Clinic.org',
        password: 'DoctorPass123!',
        role: UserRole.DOCTOR,
      })
      .expect(201);

    expect(createRes.body.data).toMatchObject({
      name: 'Dr. Alice',
      email: 'alice@clinic.org',
      role: UserRole.DOCTOR,
    });
    expect(createRes.body.data.passwordHash).toBeUndefined();

    const getRes = await request(app.getHttpServer())
      .get(`/api/users/${createRes.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(getRes.body.data.email).toBe('alice@clinic.org');
    expect(getRes.body.data.passwordHash).toBeUndefined();

    await request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Duplicate Alice',
        email: 'alice@clinic.org',
        password: 'DoctorPass123!',
      })
      .expect(409);
  });

  it('enforces RolesGuard (403) for non-ADMIN and returns 404 when accessing another user resource', async () => {
    const registerRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Patient Bob',
        email: 'bob@example.com',
        password: 'Password123!',
      })
      .expect(201);

    const patientToken = registerRes.body.data.accessToken as string;
    const patientId = registerRes.body.data.user.id as string;

    await request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', `Bearer ${patientToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        name: 'Forbidden Create',
        email: 'forbidden@clinic.org',
        password: 'Password123!',
      })
      .expect(403);

    const selfRes = await request(app.getHttpServer())
      .get(`/api/users/${patientId}`)
      .set('Authorization', `Bearer ${patientToken}`)
      .expect(200);
    expect(selfRes.body.data.id).toBe(patientId);

    // Requesting another user's private resource returns 404 (not 403)
    await request(app.getHttpServer())
      .get(`/api/users/${adminId}`)
      .set('Authorization', `Bearer ${patientToken}`)
      .expect(404);
  });

  it('validates DTOs and UUID params cleanly for ADMIN', async () => {
    await request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'A',
        email: 'not-an-email',
        password: '123',
      })
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/users/not-a-uuid')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/users/00000000-0000-4000-8000-000000000000')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });
});
