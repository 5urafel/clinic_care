import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import { SlotsService } from '../slots/slots.service.js';
import { AppointmentPolicy } from './appointment.policy.js';
import { CreateAppointmentDto } from './dto/create-appointment.dto.js';
import { UpdateAppointmentStatusDto } from './dto/update-appointment-status.dto.js';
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

  reschedule(
    id: string,
    actor: AuthenticatedUser,
    dto: CreateAppointmentDto,
  ): Appointment {
    const appointment = this.findByIdOrFail(id);
    this.assertCanManage(actor, appointment);
    this.assertCanReschedule(appointment);

    const { newSlot } = this.slotsService.moveBooking(
      appointment.slotId,
      dto.slotId,
      appointment.doctorId,
    );

    appointment.slotId = newSlot.id;
    this.logger.log(
      `Rescheduled appointment ${id} to slot ${newSlot.id}`,
    );
    return appointment;
  }

  cancel(
    id: string,
    actor: AuthenticatedUser,
  ): Appointment {
    const appointment = this.findByIdOrFail(id);
    this.assertCanManage(actor, appointment);
    this.assertStatusTransition(
      appointment.status,
      AppointmentStatus.CANCELLED,
    );

    this.slotsService.releaseSlot(appointment.slotId);
    appointment.status = AppointmentStatus.CANCELLED;
    this.logger.log(`Cancelled appointment ${id}`);
    return appointment;
  }

  updateStatus(
    id: string,
    actor: AuthenticatedUser,
    dto: UpdateAppointmentStatusDto,
  ): Appointment {
    const appointment = this.findByIdOrFail(id);

    if (!this.appointmentPolicy.canUpdateStatus(actor, appointment)) {
      throw new NotFoundException(`Appointment with id "${id}" not found`);
    }

    this.assertStatusTransition(appointment.status, dto.status);
    appointment.status = dto.status;
    this.logger.log(
      `Updated appointment ${id} status to ${dto.status}`,
    );
    return appointment;
  }

  private assertCanManage(
    actor: AuthenticatedUser,
    appointment: Appointment,
  ): void {
    if (!this.appointmentPolicy.canManage(actor, appointment)) {
      throw new NotFoundException(
        `Appointment with id "${appointment.id}" not found`,
      );
    }
  }

  private assertCanReschedule(appointment: Appointment): void {
    if (
      appointment.status !== AppointmentStatus.PENDING &&
      appointment.status !== AppointmentStatus.CONFIRMED
    ) {
      throw new ConflictException(
        `Appointment cannot be rescheduled from ${appointment.status}`,
      );
    }
  }

  private assertStatusTransition(
    currentStatus: AppointmentStatus,
    nextStatus: AppointmentStatus,
  ): void {
    const allowedTransitions: Record<
      AppointmentStatus,
      readonly AppointmentStatus[]
    > = {
      [AppointmentStatus.PENDING]: [
        AppointmentStatus.CONFIRMED,
        AppointmentStatus.CANCELLED,
      ],
      [AppointmentStatus.CONFIRMED]: [
        AppointmentStatus.IN_PROGRESS,
        AppointmentStatus.CANCELLED,
      ],
      [AppointmentStatus.IN_PROGRESS]: [
        AppointmentStatus.COMPLETED,
        AppointmentStatus.CANCELLED,
      ],
      [AppointmentStatus.COMPLETED]: [],
      [AppointmentStatus.CANCELLED]: [],
    };

    if (!allowedTransitions[currentStatus].includes(nextStatus)) {
      throw new BadRequestException(
        `Invalid appointment status transition from ${currentStatus} to ${nextStatus}`,
      );
    }
  }
}
