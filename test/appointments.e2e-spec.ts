import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import type { AppConfig } from './../src/config/app.config.js';
import { configureApp } from './../src/config/app.setup.js';

describe('AppointmentsController (e2e)', () => {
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

  async function createDoctorAndSlot(): Promise<{
    slotId: string;
    doctorId: string;
  }> {
    const doctorRes = await request(app.getHttpServer())
      .post('/api/doctors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dr. Appointment',
        email: 'appointment.doctor@clinic.org',
        password: 'DoctorPass123!',
        specialty: 'General Practice',
      })
      .expect(201);

    const doctorLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'appointment.doctor@clinic.org',
        password: 'DoctorPass123!',
      })
      .expect(200);

    const slotRes = await request(app.getHttpServer())
      .post('/api/slots')
      .set('Authorization', `Bearer ${doctorLogin.body.data.accessToken}`)
      .send({
        startTime: '2026-12-20T09:00:00.000Z',
        endTime: '2026-12-20T09:30:00.000Z',
      })
      .expect(201);

    return {
      slotId: slotRes.body.data.id as string,
      doctorId: doctorRes.body.data.id as string,
    };
  }

  async function registerPatient(
    email: string,
  ): Promise<{ id: string; token: string }> {
    const response = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Appointment Patient',
        email,
        password: 'PatientPass123!',
      })
      .expect(201);

    return {
      id: response.body.data.user.id as string,
      token: response.body.data.accessToken as string,
    };
  }

  it('books an available slot using the authenticated patient id', async () => {
    const slot = await createDoctorAndSlot();
    const patient = await registerPatient('appointment.patient@example.com');

    const response = await request(app.getHttpServer())
      .post('/api/appointments')
      .set('Authorization', `Bearer ${patient.token}`)
      .send({ slotId: slot.slotId })
      .expect(201);

    expect(response.body.data).toMatchObject({
      patientId: patient.id,
      doctorId: slot.doctorId,
      slotId: slot.slotId,
      status: 'PENDING',
    });
    expect(response.body.data.patientId).not.toBe(
      '00000000-0000-4000-8000-000000000000',
    );

    const availableSlots = await request(app.getHttpServer())
      .get(`/api/doctors/${slot.doctorId}/slots`)
      .set('Authorization', `Bearer ${patient.token}`)
      .expect(200);
    expect(availableSlots.body.data).toHaveLength(0);
  });

  it('prevents two concurrent requests from booking the same slot', async () => {
    const slot = await createDoctorAndSlot();
    const firstPatient = await registerPatient('first.patient@example.com');
    const secondPatient = await registerPatient('second.patient@example.com');

    const responses = await Promise.all([
      request(app.getHttpServer())
        .post('/api/appointments')
        .set('Authorization', `Bearer ${firstPatient.token}`)
        .send({ slotId: slot.slotId }),
      request(app.getHttpServer())
        .post('/api/appointments')
        .set('Authorization', `Bearer ${secondPatient.token}`)
        .send({ slotId: slot.slotId }),
    ]);

    expect(
      responses
        .map((response) => response.status)
        .sort((left, right) => left - right),
    ).toEqual([201, 409]);
  });

  it('rejects patientId in the request body', async () => {
    const slot = await createDoctorAndSlot();
    const patient = await registerPatient('body.patient@example.com');

    await request(app.getHttpServer())
      .post('/api/appointments')
      .set('Authorization', `Bearer ${patient.token}`)
      .send({
        slotId: slot.slotId,
        patientId: '00000000-0000-4000-8000-000000000000',
      })
      .expect(400);
  });

  it('requires PATIENT role to book', async () => {
    const slot = await createDoctorAndSlot();
    const doctorLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'appointment.doctor@clinic.org',
        password: 'DoctorPass123!',
      })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/appointments')
      .set('Authorization', `Bearer ${doctorLogin.body.data.accessToken}`)
      .send({ slotId: slot.slotId })
      .expect(403);
  });
});
