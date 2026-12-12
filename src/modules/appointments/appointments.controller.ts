import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '../../common/enums/user-role.enum.js';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import { AppointmentPolicyGuard } from './appointment-policy.guard.js';
import { AppointmentsService } from './appointments.service.js';
import { AppointmentResponseDto } from './dto/appointment-response.dto.js';
import { CreateAppointmentDto } from './dto/create-appointment.dto.js';
import { AppointmentMapper } from './mappers/appointment.mapper.js';

@ApiTags('Appointments')
@ApiBearerAuth('bearer')
@ApiUnauthorizedResponse({ description: 'Missing or invalid JWT token' })
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Post()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @SkipThrottle({ login: true, ai: true, upload: true })
  @Roles(UserRole.PATIENT)
  @ApiOperation({ summary: 'Book an available slot (PATIENT only)' })
  @ApiCreatedResponse({ type: AppointmentResponseDto })
  @ApiForbiddenResponse({ description: 'Requires PATIENT role' })
  @ApiNotFoundResponse({ description: 'Slot not found' })
  @ApiConflictResponse({ description: 'Slot is no longer available' })
  create(
    @Body() dto: CreateAppointmentDto,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): AppointmentResponseDto {
    const appointment = this.appointmentsService.create(
      currentUser.id,
      dto,
    );
    return AppointmentMapper.toResponse(appointment);
  }

  @Get()
  @SkipThrottle({
    default: true,
    login: true,
    ai: true,
    upload: true,
  })
  @ApiOperation({ summary: 'List appointments visible to the signed-in user' })
  @ApiOkResponse({ type: [AppointmentResponseDto] })
  findAll(
    @CurrentUser() currentUser: AuthenticatedUser,
  ): AppointmentResponseDto[] {
    return this.appointmentsService
      .findAllForActor(currentUser)
      .map((appointment) =>
        AppointmentMapper.toResponse(appointment),
      );
  }

  @Get(':id')
  @UseGuards(AppointmentPolicyGuard)
  @SkipThrottle({
    default: true,
    login: true,
    ai: true,
    upload: true,
  })
  @ApiOperation({ summary: 'Get a visible appointment by ID' })
  @ApiOkResponse({ type: AppointmentResponseDto })
  @ApiNotFoundResponse({ description: 'Appointment not found' })
  findById(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): AppointmentResponseDto {
    const appointment = this.appointmentsService.findByIdForActor(
      id,
      currentUser,
    );
    return AppointmentMapper.toResponse(appointment);
  }
}
