import { Injectable } from '@nestjs/common';
import { UserRole } from '../../common/enums/user-role.enum.js';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import type { Appointment } from './entities/appointment.entity.js';

@Injectable()
export class AppointmentPolicy {
  canView(actor: AuthenticatedUser, appointment: Appointment): boolean {
    return this.canManage(actor, appointment);
  }

  canManage(actor: AuthenticatedUser, appointment: Appointment): boolean {
    if (actor.role === UserRole.ADMIN) {
      return true;
    }
    if (actor.role === UserRole.PATIENT) {
      return actor.id === appointment.patientId;
    }
    if (actor.role === UserRole.DOCTOR) {
      return actor.id === appointment.doctorId;
    }
    return false;
  }

  canUpdateStatus(
    actor: AuthenticatedUser,
    appointment: Appointment,
  ): boolean {
    return (
      actor.role === UserRole.ADMIN ||
      (actor.role === UserRole.DOCTOR &&
        actor.id === appointment.doctorId)
    );
  }
}
