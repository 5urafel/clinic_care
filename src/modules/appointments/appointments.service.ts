import { randomUUID } from 'node:crypto';
import {
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import { SlotsService } from '../slots/slots.service.js';
import { AppointmentPolicy } from './appointment.policy.js';
import { CreateAppointmentDto } from './dto/create-appointment.dto.js';
import {
  Appointment,
  AppointmentStatus,
} from './entities/appointment.entity.js';

@Injectable()
export class AppointmentsService {
  private readonly logger = new Logger(AppointmentsService.name);
  private readonly appointmentsById = new Map<string, Appointment>();

  constructor(
    private readonly slotsService: SlotsService,
    private readonly appointmentPolicy: AppointmentPolicy,
  ) {}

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

  findAllForActor(actor: AuthenticatedUser): Appointment[] {
    return Array.from(this.appointmentsById.values()).filter(
      (appointment) =>
        this.appointmentPolicy.canView(actor, appointment),
    );
  }

  findByIdForActor(
    id: string,
    actor: AuthenticatedUser,
  ): Appointment {
    const appointment = this.findByIdOrFail(id);

    if (!this.appointmentPolicy.canView(actor, appointment)) {
      throw new NotFoundException(`Appointment with id "${id}" not found`);
    }

    return appointment;
  }

  findByIdOrFail(id: string): Appointment {
    const appointment = this.appointmentsById.get(id);
    if (!appointment) {
      throw new NotFoundException(`Appointment with id "${id}" not found`);
    }
    return appointment;
  }
}
