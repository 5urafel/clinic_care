import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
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
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '../../common/enums/user-role.enum.js';
import { CreateDoctorDto } from './dto/create-doctor.dto.js';
import { DoctorResponseDto } from './dto/doctor-response.dto.js';
import { UpdateDoctorDto } from './dto/update-doctor.dto.js';
import { DoctorsService } from './doctors.service.js';
import { DoctorMapper } from './mappers/doctor.mapper.js';

@ApiTags('Doctors')
@ApiBearerAuth('bearer')
@ApiUnauthorizedResponse({ description: 'Missing or invalid JWT token' })
@Controller('doctors')
export class DoctorsController {
  constructor(private readonly doctorsService: DoctorsService) {}

  @Post()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @SkipThrottle({ login: true, ai: true, upload: true })
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a doctor account and profile (ADMIN only)' })
  @ApiCreatedResponse({ type: DoctorResponseDto })
  @ApiForbiddenResponse({ description: 'Requires ADMIN role' })
  @ApiConflictResponse({ description: 'Email already registered' })
  async create(
    @Body() createDoctorDto: CreateDoctorDto,
  ): Promise<DoctorResponseDto> {
    const doctor = await this.doctorsService.create(createDoctorDto);
    return DoctorMapper.toResponse(doctor);
  }

  @Get()
  @SkipThrottle({
    default: true,
    login: true,
    ai: true,
    upload: true,
  })
  @ApiOperation({ summary: 'List all doctors (signed-in users)' })
  @ApiOkResponse({ type: [DoctorResponseDto] })
  findAll(): DoctorResponseDto[] {
    return DoctorMapper.toResponseList(this.doctorsService.findAll());
  }

  @Get(':id')
  @SkipThrottle({
    default: true,
    login: true,
    ai: true,
    upload: true,
  })
  @ApiOperation({ summary: 'View a doctor (signed-in users)' })
  @ApiOkResponse({ type: DoctorResponseDto })
  @ApiNotFoundResponse({ description: 'Doctor not found' })
  findById(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): DoctorResponseDto {
    return DoctorMapper.toResponse(this.doctorsService.findByIdOrFail(id));
  }

  @Patch(':id')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @SkipThrottle({ login: true, ai: true, upload: true })
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a doctor (ADMIN only)' })
  @ApiOkResponse({ type: DoctorResponseDto })
  @ApiForbiddenResponse({ description: 'Requires ADMIN role' })
  @ApiNotFoundResponse({ description: 'Doctor not found' })
  @ApiConflictResponse({ description: 'Email already registered' })
  async update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() updateDoctorDto: UpdateDoctorDto,
  ): Promise<DoctorResponseDto> {
    const doctor = await this.doctorsService.update(id, updateDoctorDto);
    return DoctorMapper.toResponse(doctor);
  }

  @Delete(':id')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @SkipThrottle({ login: true, ai: true, upload: true })
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a doctor account and profile (ADMIN only)' })
  @ApiForbiddenResponse({ description: 'Requires ADMIN role' })
  @ApiNotFoundResponse({ description: 'Doctor not found' })
  remove(@Param('id', new ParseUUIDPipe()) id: string): void {
    this.doctorsService.remove(id);
  }
}
