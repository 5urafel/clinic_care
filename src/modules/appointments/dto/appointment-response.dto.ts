import { ApiProperty } from '@nestjs/swagger';
import { AppointmentStatus } from '../entities/appointment.entity.js';

export class AppointmentResponseDto {
  @ApiProperty({ example: '8a1c6f1b-6d3c-4e1a-9a3e-2d1a0f9d1234' })
  id: string;

  @ApiProperty({ example: '8a1c6f1b-6d3c-4e1a-9a3e-2d1a0f9d1234' })
  patientId: string;

  @ApiProperty({ example: '8a1c6f1b-6d3c-4e1a-9a3e-2d1a0f9d1234' })
  doctorId: string;

  @ApiProperty({ example: '8a1c6f1b-6d3c-4e1a-9a3e-2d1a0f9d1234' })
  slotId: string;

  @ApiProperty({
    enum: AppointmentStatus,
    example: AppointmentStatus.PENDING,
  })
  status: AppointmentStatus;

  @ApiProperty({ example: '2026-12-11T09:30:00.000Z' })
  createdAt: Date;
}
