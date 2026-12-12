import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../../../common/enums/user-role.enum.js';

export class DoctorResponseDto {
  @ApiProperty({ example: '8a1c6f1b-6d3c-4e1a-9a3e-2d1a0f9d1234' })
  id: string;

  @ApiProperty({ example: 'Dr. Jane Doe' })
  name: string;

  @ApiProperty({ example: 'jane.doe@cliniccare.local' })
  email: string;

  @ApiProperty({ enum: UserRole, example: UserRole.DOCTOR })
  role: UserRole;

  @ApiProperty({ example: 'Cardiology' })
  specialty: string;

  @ApiProperty({ example: '2026-12-11T09:30:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2026-12-11T09:30:00.000Z' })
  updatedAt: Date;
}
