import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsOptional,
} from 'class-validator';
import { SlotStatus } from '../entities/slot.entity.js';

export class CreateSlotDto {
  @ApiProperty({ example: '2026-12-14T09:00:00.000Z' })
  @IsDateString()
  startTime: string;

  @ApiProperty({ example: '2026-12-14T09:30:00.000Z' })
  @IsDateString()
  endTime: string;

  @ApiPropertyOptional({
    enum: SlotStatus,
    default: SlotStatus.AVAILABLE,
  })
  @IsOptional()
  @IsEnum(SlotStatus)
  status?: SlotStatus;
}
