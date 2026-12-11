import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../../../common/enums/user-role.enum.js';

export class UserResponseDto {
  @ApiProperty({ example: '8a1c6f1b-6d3c-4e1a-9a3e-2d1a0f9d1234' })
  id: string;

  @ApiProperty({ example: 'Jane Doe' })
  name: string;

  @ApiProperty({ example: 'jane.doe@example.com' })
  email: string;

  @ApiProperty({ enum: UserRole, example: UserRole.PATIENT })
  role: UserRole;

  @ApiProperty({ example: '2026-12-11T09:30:00.000Z' })
  createdAt: Date;
}
