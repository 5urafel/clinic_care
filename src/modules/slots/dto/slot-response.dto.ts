import { ApiProperty } from '@nestjs/swagger';
import { SlotStatus } from '../entities/slot.entity.js';

export class SlotResponseDto {
  @ApiProperty({ example: '8a1c6f1b-6d3c-4e1a-9a3e-2d1a0f9d1234' })
  id: string;

  @ApiProperty({ example: '8a1c6f1b-6d3c-4e1a-9a3e-2d1a0f9d1234' })
  doctorId: string;

  @ApiProperty({ example: '2026-12-14T09:00:00.000Z' })
  startTime: Date;

  @ApiProperty({ example: '2026-12-14T09:30:00.000Z' })
  endTime: Date;

  @ApiProperty({ enum: SlotStatus, example: SlotStatus.AVAILABLE })
  status: SlotStatus;

  @ApiProperty({ example: '2026-12-11T09:30:00.000Z' })
  createdAt: Date;
}
