import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import type { AppConfig } from './../src/config/app.config.js';
import { configureApp } from './../src/config/app.setup.js';

describe('Appointment management (e2e)', () => {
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
        name: 'Management Patient',
        email,
        password: 'PatientPass123!',
      })
      .expect(201);

    return {
      id: response.body.data.user.id as string,
      token: response.body.data.accessToken as string,
    };
  }

  async function createDoctorAndSlots(): Promise<{
    doctorId: string;
    doctorToken: string;
    slotIds: string[];
  }> {
    const doctorRes = await request(app.getHttpServer())
      .post('/api/doctors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dr. Management',
        email: 'management.doctor@clinic.org',
        password: 'DoctorPass123!',
        specialty: 'General Practice',
      })
      .expect(201);

    const doctorLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'management.doctor@clinic.org',
        password: 'DoctorPass123!',
      })
      .expect(200);
    const doctorToken = doctorLogin.body.data.accessToken as string;

    const slotIds: string[] = [];
    for (const [startTime, endTime] of [
      ['2026-12-22T09:00:00.000Z', '2026-12-22T09:30:00.000Z'],
      ['2026-12-22T10:00:00.000Z', '2026-12-22T10:30:00.000Z'],
    ]) {
      const slotRes = await request(app.getHttpServer())
        .post('/api/slots')
        .set('Authorization', `Bearer ${doctorToken}`)
        .send({ startTime, endTime })
        .expect(201);
      slotIds.push(slotRes.body.data.id as string);
    }

    return {
      doctorId: doctorRes.body.data.id as string,
      doctorToken,
      slotIds,
    };
  }

  async function book(
    patientToken: string,
    slotId: string,
  ): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/api/appointments')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ slotId })
      .expect(201);
    return response.body.data.id as string;
  }

  it('lets a patient reschedule and frees the old slot', async () => {
    const doctor = await createDoctorAndSlots();
    const patient = await registerPatient('reschedule.patient@example.com');
    const appointmentId = await book(patient.token, doctor.slotIds[0]);

    const rescheduleRes = await request(app.getHttpServer())
      .patch(`/api/appointments/${appointmentId}/reschedule`)
      .set('Authorization', `Bearer ${patient.token}`)
      .send({ slotId: doctor.slotIds[1] })
      .expect(200);
    expect(rescheduleRes.body.data.slotId).toBe(doctor.slotIds[1]);

    const available = await request(app.getHttpServer())
      .get(`/api/doctors/${doctor.doctorId}/slots`)
      .set('Authorization', `Bearer ${patient.token}`)
      .expect(200);
    expect(available.body.data.map((slot: { id: string }) => slot.id))
      .toContain(doctor.slotIds[0]);
  });

  it('lets a patient cancel and frees the booked slot', async () => {
    const doctor = await createDoctorAndSlots();
    const patient = await registerPatient('cancel.patient@example.com');
    const appointmentId = await book(patient.token, doctor.slotIds[0]);

    const cancelRes = await request(app.getHttpServer())
      .patch(`/api/appointments/${appointmentId}/cancel`)
      .set('Authorization', `Bearer ${patient.token}`)
      .expect(200);
    expect(cancelRes.body.data.status).toBe('CANCELLED');

    const available = await request(app.getHttpServer())
      .get(`/api/doctors/${doctor.doctorId}/slots`)
      .set('Authorization', `Bearer ${patient.token}`)
      .expect(200);
    expect(available.body.data.map((slot: { id: string }) => slot.id))
      .toContain(doctor.slotIds[0]);
  });

  it('lets the assigned doctor make valid status transitions only', async () => {
    const doctor = await createDoctorAndSlots();
    const patient = await registerPatient('status.patient@example.com');
    const appointmentId = await book(patient.token, doctor.slotIds[0]);

    for (const status of ['CONFIRMED', 'IN_PROGRESS', 'COMPLETED']) {
      const response = await request(app.getHttpServer())
        .patch(`/api/appointments/${appointmentId}/status`)
        .set('Authorization', `Bearer ${doctor.doctorToken}`)
        .send({ status })
        .expect(200);
      expect(response.body.data.status).toBe(status);
    }

    const invalid = await request(app.getHttpServer())
      .patch(`/api/appointments/${appointmentId}/status`)
      .set('Authorization', `Bearer ${doctor.doctorToken}`)
      .send({ status: 'CANCELLED' })
      .expect(400);
    expect(invalid.body.message).toContain(
      'Invalid appointment status transition',
    );
  });

  it('allows admins to manage another patient appointment', async () => {
    const doctor = await createDoctorAndSlots();
    const patient = await registerPatient('admin.patient@example.com');
    const appointmentId = await book(patient.token, doctor.slotIds[0]);

    await request(app.getHttpServer())
      .patch(`/api/appointments/${appointmentId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/appointments/${appointmentId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'CONFIRMED' })
      .expect(400);
  });
});
