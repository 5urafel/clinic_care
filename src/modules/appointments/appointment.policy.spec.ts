import { UserRole } from '../../common/enums/user-role.enum.js';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import { AppointmentPolicy } from './appointment.policy.js';
import {
  Appointment,
  AppointmentStatus,
} from './entities/appointment.entity.js';

describe('AppointmentPolicy', () => {
  const policy = new AppointmentPolicy();
  const appointment: Appointment = {
    id: '8a1c6f1b-6d3c-4e1a-9a3e-2d1a0f9d1234',
    patientId: 'patient-id',
    doctorId: 'doctor-id',
    slotId: 'slot-id',
    status: AppointmentStatus.PENDING,
    createdAt: new Date('2026-12-12T00:00:00.000Z'),
  };

  function actor(
    role: UserRole,
    id: string,
  ): AuthenticatedUser {
    return {
      id,
      email: `${id}@example.com`,
      role,
    };
  }

  it('allows patients to view and manage only their own appointments', () => {
    const ownPatient = actor(UserRole.PATIENT, 'patient-id');
    const otherPatient = actor(UserRole.PATIENT, 'other-patient');

    expect(policy.canView(ownPatient, appointment)).toBe(true);
    expect(policy.canManage(ownPatient, appointment)).toBe(true);
    expect(policy.canUpdateStatus(ownPatient, appointment)).toBe(false);
    expect(policy.canView(otherPatient, appointment)).toBe(false);
  });

  it('allows doctors to view and manage only assigned appointments', () => {
    const assignedDoctor = actor(UserRole.DOCTOR, 'doctor-id');
    const otherDoctor = actor(UserRole.DOCTOR, 'other-doctor');

    expect(policy.canView(assignedDoctor, appointment)).toBe(true);
    expect(policy.canManage(assignedDoctor, appointment)).toBe(true);
    expect(policy.canUpdateStatus(assignedDoctor, appointment)).toBe(true);
    expect(policy.canView(otherDoctor, appointment)).toBe(false);
  });

  it('allows admins to view and manage every appointment', () => {
    const admin = actor(UserRole.ADMIN, 'admin-id');

    expect(policy.canView(admin, appointment)).toBe(true);
    expect(policy.canManage(admin, appointment)).toBe(true);
    expect(policy.canUpdateStatus(admin, appointment)).toBe(true);
  });
});
