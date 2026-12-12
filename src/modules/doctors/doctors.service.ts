import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { UserRole } from '../../common/enums/user-role.enum.js';
import {
  UsersService,
  type UpdateUserData,
} from '../users/users.service.js';
import { CreateDoctorDto } from './dto/create-doctor.dto.js';
import { UpdateDoctorDto } from './dto/update-doctor.dto.js';
import {
  DoctorProfile,
  type DoctorWithUser,
} from './entities/doctor.entity.js';

@Injectable()
export class DoctorsService {
  private readonly logger = new Logger(DoctorsService.name);
  private readonly profilesById = new Map<string, DoctorProfile>();

  constructor(private readonly usersService: UsersService) {}

  async create(dto: CreateDoctorDto): Promise<DoctorWithUser> {
    const user = await this.usersService.create({
      name: dto.name,
      email: dto.email,
      password: dto.password,
      role: UserRole.DOCTOR,
    });
    const now = new Date();
    const profile: DoctorProfile = {
      id: user.id,
      specialty: dto.specialty.trim(),
      createdAt: now,
      updatedAt: now,
    };

    this.profilesById.set(profile.id, profile);
    this.logger.log(`Created doctor profile ${profile.id}`);
    return { profile, user };
  }

  findAll(): DoctorWithUser[] {
    return Array.from(this.profilesById.values()).map((profile) =>
      this.toDoctorWithUser(profile),
    );
  }

  findByIdOrFail(id: string): DoctorWithUser {
    const profile = this.profilesById.get(id);
    if (!profile) {
      throw new NotFoundException(`Doctor with id "${id}" not found`);
    }
    return this.toDoctorWithUser(profile);
  }

  async update(
    id: string,
    dto: UpdateDoctorDto,
  ): Promise<DoctorWithUser> {
    const doctor = this.findByIdOrFail(id);
    const userChanges: UpdateUserData = {
      name: dto.name,
      email: dto.email,
      password: dto.password,
    };
    const user = await this.usersService.update(doctor.user.id, userChanges);

    if (dto.specialty !== undefined) {
      doctor.profile.specialty = dto.specialty.trim();
      doctor.profile.updatedAt = new Date();
    }

    this.logger.log(`Updated doctor profile ${id}`);
    return { profile: doctor.profile, user };
  }

  remove(id: string): void {
    const doctor = this.findByIdOrFail(id);
    this.usersService.remove(doctor.user.id);
    this.profilesById.delete(id);
    this.logger.log(`Removed doctor profile ${id}`);
  }

  private toDoctorWithUser(profile: DoctorProfile): DoctorWithUser {
    const user = this.usersService.findById(profile.id);
    if (!user) {
      throw new NotFoundException(`Doctor with id "${profile.id}" not found`);
    }
    return { profile, user };
  }
}
