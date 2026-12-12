import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { UserRole } from './../src/common/enums/user-role.enum.js';
import type { AppConfig } from './../src/config/app.config.js';
import { configureApp } from './../src/config/app.setup.js';

describe('DoctorsController (e2e)', () => {
  let app: INestApplication<App>;
  let adminToken: string;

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
  });

  afterEach(async () => {
    await app.close();
  });

  it('allows ADMIN to create a DOCTOR account and profile', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/doctors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dr. Alice',
        email: 'Alice@Clinic.org',
        password: 'DoctorPass123!',
        specialty: 'Cardiology',
      })
      .expect(201);

    expect(response.body.data).toMatchObject({
      name: 'Dr. Alice',
      email: 'alice@clinic.org',
      role: UserRole.DOCTOR,
      specialty: 'Cardiology',
    });
    expect(response.body.data.passwordHash).toBeUndefined();
  });

  it('allows any signed-in user to list and view doctors', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/doctors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dr. Bob',
        email: 'bob.doctor@clinic.org',
        password: 'DoctorPass123!',
        specialty: 'Neurology',
      })
      .expect(201);

    const patientRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Patient Carol',
        email: 'carol@example.com',
        password: 'PatientPass123!',
      })
      .expect(201);
    const patientToken = patientRes.body.data.accessToken as string;

    const listRes = await request(app.getHttpServer())
      .get('/api/doctors')
      .set('Authorization', `Bearer ${patientToken}`)
      .expect(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0]).toMatchObject({
      id: createRes.body.data.id,
      specialty: 'Neurology',
    });

    const viewRes = await request(app.getHttpServer())
      .get(`/api/doctors/${createRes.body.data.id}`)
      .set('Authorization', `Bearer ${patientToken}`)
      .expect(200);
    expect(viewRes.body.data.email).toBe('bob.doctor@clinic.org');
    expect(viewRes.body.data.passwordHash).toBeUndefined();
  });

  it('enforces ADMIN role for create, update, and remove', async () => {
    const patientRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Patient Dana',
        email: 'dana@example.com',
        password: 'PatientPass123!',
      })
      .expect(201);
    const patientToken = patientRes.body.data.accessToken as string;

    await request(app.getHttpServer())
      .post('/api/doctors')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        name: 'Dr. Forbidden',
        email: 'forbidden@clinic.org',
        password: 'DoctorPass123!',
        specialty: 'Pediatrics',
      })
      .expect(403);

    await request(app.getHttpServer())
      .patch('/api/doctors/00000000-0000-4000-8000-000000000000')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ specialty: 'Pediatrics' })
      .expect(403);

    await request(app.getHttpServer())
      .delete('/api/doctors/00000000-0000-4000-8000-000000000000')
      .set('Authorization', `Bearer ${patientToken}`)
      .expect(403);
  });

  it('allows ADMIN to update and remove doctors', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/doctors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dr. Erin',
        email: 'erin@clinic.org',
        password: 'DoctorPass123!',
        specialty: 'General Practice',
      })
      .expect(201);
    const doctorId = createRes.body.data.id as string;

    const updateRes = await request(app.getHttpServer())
      .patch(`/api/doctors/${doctorId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dr. Erin Stone',
        specialty: 'Dermatology',
      })
      .expect(200);

    expect(updateRes.body.data).toMatchObject({
      id: doctorId,
      name: 'Dr. Erin Stone',
      specialty: 'Dermatology',
      role: UserRole.DOCTOR,
    });

    await request(app.getHttpServer())
      .delete(`/api/doctors/${doctorId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);

    await request(app.getHttpServer())
      .get(`/api/doctors/${doctorId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });
});
