import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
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
import { AppointmentPolicyAction } from './appointment-policy-action.decorator.js';
import { AppointmentsService } from './appointments.service.js';
import { AppointmentResponseDto } from './dto/appointment-response.dto.js';
import { CreateAppointmentDto } from './dto/create-appointment.dto.js';
import { UpdateAppointmentStatusDto } from './dto/update-appointment-status.dto.js';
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

  @Patch(':id/reschedule')
  @UseGuards(AppointmentPolicyGuard)
  @AppointmentPolicyAction('manage')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @SkipThrottle({ login: true, ai: true, upload: true })
  @ApiOperation({ summary: 'Reschedule an appointment' })
  @ApiOkResponse({ type: AppointmentResponseDto })
  @ApiNotFoundResponse({ description: 'Appointment or slot not found' })
  @ApiConflictResponse({ description: 'Slot or appointment cannot be changed' })
  reschedule(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateAppointmentDto,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): AppointmentResponseDto {
    const appointment = this.appointmentsService.reschedule(
      id,
      currentUser,
      dto,
    );
    return AppointmentMapper.toResponse(appointment);
  }

  @Patch(':id/cancel')
  @UseGuards(AppointmentPolicyGuard)
  @AppointmentPolicyAction('manage')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @SkipThrottle({ login: true, ai: true, upload: true })
  @ApiOperation({ summary: 'Cancel an appointment and free its slot' })
  @ApiOkResponse({ type: AppointmentResponseDto })
  @ApiNotFoundResponse({ description: 'Appointment not found' })
  @ApiConflictResponse({ description: 'Appointment cannot be cancelled' })
  cancel(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): AppointmentResponseDto {
    const appointment = this.appointmentsService.cancel(
      id,
      currentUser,
    );
    return AppointmentMapper.toResponse(appointment);
  }

  @Patch(':id/status')
  @UseGuards(AppointmentPolicyGuard)
  @AppointmentPolicyAction('updateStatus')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @SkipThrottle({ login: true, ai: true, upload: true })
  @ApiOperation({ summary: 'Update an appointment status' })
  @ApiOkResponse({ type: AppointmentResponseDto })
  @ApiNotFoundResponse({ description: 'Appointment not found' })
  @ApiConflictResponse({ description: 'Invalid status transition' })
  updateStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateAppointmentStatusDto,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): AppointmentResponseDto {
    const appointment = this.appointmentsService.updateStatus(
      id,
      currentUser,
      dto,
    );
    return AppointmentMapper.toResponse(appointment);
  }
}
