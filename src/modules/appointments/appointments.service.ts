import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { SlotsService } from '../slots/slots.service.js';
import { CreateAppointmentDto } from './dto/create-appointment.dto.js';
import {
  Appointment,
  AppointmentStatus,
} from './entities/appointment.entity.js';

@Injectable()
export class AppointmentsService {
  private readonly logger = new Logger(AppointmentsService.name);
  private readonly appointmentsById = new Map<string, Appointment>();

  constructor(private readonly slotsService: SlotsService) {}

  create(
    patientId: string,
    dto: CreateAppointmentDto,
  ): Appointment {
    const slot = this.slotsService.bookAvailableSlot(dto.slotId);
    const appointment: Appointment = {
      id: randomUUID(),
      patientId,
      doctorId: slot.doctorId,
      slotId: slot.id,
      status: AppointmentStatus.PENDING,
      createdAt: new Date(),
    };

    this.appointmentsById.set(appointment.id, appointment);
    this.logger.log(
      `Created appointment ${appointment.id} for patient ${patientId}`,
    );
    return appointment;
  }
}
