import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class CreateAppointmentDto {
  @ApiProperty({
    example: '8a1c6f1b-6d3c-4e1a-9a3e-2d1a0f9d1234',
  })
  @IsUUID()
  slotId: string;
}
