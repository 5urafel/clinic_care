import { AppointmentResponseDto } from '../dto/appointment-response.dto.js';
import type { Appointment } from '../entities/appointment.entity.js';

export class AppointmentMapper {
  static toResponse(appointment: Appointment): AppointmentResponseDto {
    return {
      id: appointment.id,
      patientId: appointment.patientId,
      doctorId: appointment.doctorId,
      slotId: appointment.slotId,
      status: appointment.status,
      createdAt: appointment.createdAt,
    };
  }
}
