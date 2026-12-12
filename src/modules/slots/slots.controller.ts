import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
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
import { CreateSlotDto } from './dto/create-slot.dto.js';
import { SlotResponseDto } from './dto/slot-response.dto.js';
import { SlotMapper } from './mappers/slot.mapper.js';
import { SlotsService } from './slots.service.js';

@ApiTags('Slots')
@ApiBearerAuth('bearer')
@ApiUnauthorizedResponse({ description: 'Missing or invalid JWT token' })
@Controller()
export class SlotsController {
  constructor(private readonly slotsService: SlotsService) {}

  @Post('slots')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @SkipThrottle({ login: true, ai: true, upload: true })
  @Roles(UserRole.DOCTOR)
  @ApiOperation({ summary: 'Create an availability slot (DOCTOR only)' })
  @ApiCreatedResponse({ type: SlotResponseDto })
  @ApiForbiddenResponse({ description: 'Requires DOCTOR role' })
  @ApiConflictResponse({ description: 'Slot overlaps another slot' })
  async create(
    @Body() createSlotDto: CreateSlotDto,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<SlotResponseDto> {
    const slot = await this.slotsService.create(
      currentUser.id,
      createSlotDto,
    );
    return SlotMapper.toResponse(slot);
  }

  @Get('slots')
  @SkipThrottle({
    default: true,
    login: true,
    ai: true,
    upload: true,
  })
  @Roles(UserRole.DOCTOR)
  @ApiOperation({ summary: 'List the signed-in doctor slots' })
  @ApiOkResponse({ type: [SlotResponseDto] })
  @ApiForbiddenResponse({ description: 'Requires DOCTOR role' })
  findOwn(
    @CurrentUser() currentUser: AuthenticatedUser,
  ): SlotResponseDto[] {
    return SlotMapper.toResponseList(
      this.slotsService.findByDoctorId(currentUser.id),
    );
  }

  @Delete('slots/:id')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @SkipThrottle({ login: true, ai: true, upload: true })
  @Roles(UserRole.DOCTOR)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a signed-in doctor slot' })
  @ApiForbiddenResponse({ description: 'Requires DOCTOR role' })
  @ApiNotFoundResponse({ description: 'Slot not found' })
  remove(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): void {
    this.slotsService.remove(id, currentUser.id);
  }

  @Get('doctors/:doctorId/slots')
  @SkipThrottle({
    default: true,
    login: true,
    ai: true,
    upload: true,
  })
  @ApiOperation({ summary: 'View a doctor available slots' })
  @ApiOkResponse({ type: [SlotResponseDto] })
  @ApiNotFoundResponse({ description: 'Doctor not found' })
  findAvailable(
    @Param('doctorId', new ParseUUIDPipe()) doctorId: string,
  ): SlotResponseDto[] {
    return SlotMapper.toResponseList(
      this.slotsService.findAvailableByDoctorId(doctorId),
    );
  }
}
