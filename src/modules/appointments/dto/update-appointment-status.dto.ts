import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { AppointmentStatus } from '../entities/appointment.entity.js';

const UPDATABLE_STATUSES = [
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.IN_PROGRESS,
  AppointmentStatus.COMPLETED,
  AppointmentStatus.CANCELLED,
] as const;

export class UpdateAppointmentStatusDto {
  @ApiProperty({
    enum: UPDATABLE_STATUSES,
    example: AppointmentStatus.CONFIRMED,
  })
  @IsIn(UPDATABLE_STATUSES)
  status: AppointmentStatus;
}
