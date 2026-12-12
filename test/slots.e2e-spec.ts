import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import type { AppConfig } from './../src/config/app.config.js';
import { configureApp } from './../src/config/app.setup.js';

describe('SlotsController (e2e)', () => {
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

  async function createDoctor(
    name: string,
    email: string,
  ): Promise<{ id: string; token: string }> {
    const createRes = await request(app.getHttpServer())
      .post('/api/doctors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name,
        email,
        password: 'DoctorPass123!',
        specialty: 'General Practice',
      })
      .expect(201);

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email,
        password: 'DoctorPass123!',
      })
      .expect(200);

    return {
      id: createRes.body.data.id as string,
      token: loginRes.body.data.accessToken as string,
    };
  }

  it('allows a doctor to create, list, and delete only their own slots', async () => {
    const doctor = await createDoctor('Dr. Alice', 'alice.slot@clinic.org');
    const otherDoctor = await createDoctor(
      'Dr. Bob',
      'bob.slot@clinic.org',
    );

    const createRes = await request(app.getHttpServer())
      .post('/api/slots')
      .set('Authorization', `Bearer ${doctor.token}`)
      .send({
        startTime: '2026-12-14T09:00:00.000Z',
        endTime: '2026-12-14T09:30:00.000Z',
      })
      .expect(201);

    expect(createRes.body.data).toMatchObject({
      doctorId: doctor.id,
      startTime: '2026-12-14T09:00:00.000Z',
      endTime: '2026-12-14T09:30:00.000Z',
      status: 'AVAILABLE',
    });

    const ownList = await request(app.getHttpServer())
      .get('/api/slots')
      .set('Authorization', `Bearer ${doctor.token}`)
      .expect(200);
    expect(ownList.body.data).toHaveLength(1);

    await request(app.getHttpServer())
      .delete(`/api/slots/${createRes.body.data.id}`)
      .set('Authorization', `Bearer ${otherDoctor.token}`)
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/api/slots/${createRes.body.data.id}`)
      .set('Authorization', `Bearer ${doctor.token}`)
      .expect(204);
  });

  it('rejects invalid ranges and overlapping slots', async () => {
    const doctor = await createDoctor('Dr. Carol', 'carol.slot@clinic.org');

    await request(app.getHttpServer())
      .post('/api/slots')
      .set('Authorization', `Bearer ${doctor.token}`)
      .send({
        startTime: '2026-12-14T10:00:00.000Z',
        endTime: '2026-12-14T09:00:00.000Z',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/slots')
      .set('Authorization', `Bearer ${doctor.token}`)
      .send({
        startTime: '2026-12-14T11:00:00.000Z',
        endTime: '2026-12-14T12:00:00.000Z',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/slots')
      .set('Authorization', `Bearer ${doctor.token}`)
      .send({
        startTime: '2026-12-14T11:30:00.000Z',
        endTime: '2026-12-14T12:30:00.000Z',
      })
      .expect(409);
  });

  it('allows signed-in users to view only available doctor slots', async () => {
    const doctor = await createDoctor('Dr. Dana', 'dana.slot@clinic.org');

    await request(app.getHttpServer())
      .post('/api/slots')
      .set('Authorization', `Bearer ${doctor.token}`)
      .send({
        startTime: '2026-12-15T09:00:00.000Z',
        endTime: '2026-12-15T09:30:00.000Z',
        status: 'AVAILABLE',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/slots')
      .set('Authorization', `Bearer ${doctor.token}`)
      .send({
        startTime: '2026-12-15T10:00:00.000Z',
        endTime: '2026-12-15T10:30:00.000Z',
        status: 'BOOKED',
      })
      .expect(201);

    const patientRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Patient Erin',
        email: 'erin.patient@example.com',
        password: 'PatientPass123!',
      })
      .expect(201);

    const response = await request(app.getHttpServer())
      .get(`/api/doctors/${doctor.id}/slots`)
      .set(
        'Authorization',
        `Bearer ${patientRes.body.data.accessToken as string}`,
      )
      .expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].status).toBe('AVAILABLE');
  });

  it('requires DOCTOR role for slot management', async () => {
    const patientRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Patient Frank',
        email: 'frank.patient@example.com',
        password: 'PatientPass123!',
      })
      .expect(201);
    const patientToken = patientRes.body.data.accessToken as string;

    await request(app.getHttpServer())
      .post('/api/slots')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        startTime: '2026-12-16T09:00:00.000Z',
        endTime: '2026-12-16T09:30:00.000Z',
      })
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/slots')
      .set('Authorization', `Bearer ${patientToken}`)
      .expect(403);
  });
});
