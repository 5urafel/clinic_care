import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import type { AppConfig } from './../src/config/app.config.js';
import { configureApp } from './../src/config/app.setup.js';

describe('Appointment policy (e2e)', () => {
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

  async function registerPatient(
    email: string,
  ): Promise<{ id: string; token: string }> {
    const response = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Policy Patient',
        email,
        password: 'PatientPass123!',
      })
      .expect(201);

    return {
      id: response.body.data.user.id as string,
      token: response.body.data.accessToken as string,
    };
  }

  async function createDoctorAndSlot(): Promise<{
    doctorId: string;
    doctorToken: string;
    slotId: string;
  }> {
    const doctorRes = await request(app.getHttpServer())
      .post('/api/doctors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dr. Policy',
        email: 'policy.doctor@clinic.org',
        password: 'DoctorPass123!',
        specialty: 'General Practice',
      })
      .expect(201);

    const doctorLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'policy.doctor@clinic.org',
        password: 'DoctorPass123!',
      })
      .expect(200);

    const slotRes = await request(app.getHttpServer())
      .post('/api/slots')
      .set('Authorization', `Bearer ${doctorLogin.body.data.accessToken}`)
      .send({
        startTime: '2026-12-21T09:00:00.000Z',
        endTime: '2026-12-21T09:30:00.000Z',
      })
      .expect(201);

    return {
      doctorId: doctorRes.body.data.id as string,
      doctorToken: doctorLogin.body.data.accessToken as string,
      slotId: slotRes.body.data.id as string,
    };
  }

  it('filters list and get by patient, doctor, and admin visibility', async () => {
    const doctor = await createDoctorAndSlot();
    const owner = await registerPatient('owner.policy@example.com');
    const otherPatient = await registerPatient('other.policy@example.com');

    const booking = await request(app.getHttpServer())
      .post('/api/appointments')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ slotId: doctor.slotId })
      .expect(201);
    const appointmentId = booking.body.data.id as string;

    const ownerList = await request(app.getHttpServer())
      .get('/api/appointments')
      .set('Authorization', `Bearer ${owner.token}`)
      .expect(200);
    expect(ownerList.body.data).toHaveLength(1);

    const doctorList = await request(app.getHttpServer())
      .get('/api/appointments')
      .set('Authorization', `Bearer ${doctor.doctorToken}`)
      .expect(200);
    expect(doctorList.body.data).toHaveLength(1);

    const adminList = await request(app.getHttpServer())
      .get('/api/appointments')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(adminList.body.data).toHaveLength(1);

    await request(app.getHttpServer())
      .get(`/api/appointments/${appointmentId}`)
      .set('Authorization', `Bearer ${otherPatient.token}`)
      .expect(404);

    await request(app.getHttpServer())
      .get(`/api/appointments/${appointmentId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/appointments/${appointmentId}`)
      .set('Authorization', `Bearer ${doctor.doctorToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/appointments/${appointmentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });
});
