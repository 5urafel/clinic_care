import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { UserRole } from './../src/common/enums/user-role.enum.js';
import { configureApp } from './../src/config/app.setup.js';

describe('UsersController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/users returns seeded admin without passwordHash', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/users')
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.data.length).toBeGreaterThanOrEqual(1);

    const admin = response.body.data.find(
      (u: { role: string }) => u.role === UserRole.ADMIN,
    );
    expect(admin).toBeDefined();
    expect(admin.passwordHash).toBeUndefined();
    expect(admin.password).toBeUndefined();
  });

  it('POST /api/users creates a user, omits passwordHash, and enforces unique email', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/users')
      .send({
        name: 'Dr. Alice',
        email: 'Alice@Clinic.org',
        password: 'DoctorPass123!',
        role: UserRole.DOCTOR,
      })
      .expect(201);

    expect(createRes.body.success).toBe(true);
    expect(createRes.body.data).toMatchObject({
      name: 'Dr. Alice',
      email: 'alice@clinic.org',
      role: UserRole.DOCTOR,
    });
    expect(createRes.body.data.id).toBeDefined();
    expect(createRes.body.data.createdAt).toBeDefined();
    expect(createRes.body.data.passwordHash).toBeUndefined();
    expect(createRes.body.data.password).toBeUndefined();

    const getRes = await request(app.getHttpServer())
      .get(`/api/users/${createRes.body.data.id}`)
      .expect(200);
    expect(getRes.body.data.email).toBe('alice@clinic.org');
    expect(getRes.body.data.passwordHash).toBeUndefined();

    await request(app.getHttpServer())
      .post('/api/users')
      .send({
        name: 'Duplicate Alice',
        email: 'alice@clinic.org',
        password: 'DoctorPass123!',
      })
      .expect(409);
  });

  it('validates DTOs and UUID params cleanly', async () => {
    await request(app.getHttpServer())
      .post('/api/users')
      .send({
        name: 'A',
        email: 'not-an-email',
        password: '123',
      })
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/users/not-a-uuid')
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/users/00000000-0000-4000-8000-000000000000')
      .expect(404);
  });
});
