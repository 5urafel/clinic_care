import { ConflictException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { UserRole } from '../../common/enums/user-role.enum.js';
import type { AppConfig } from '../../config/app.config.js';
import { UserMapper } from './mappers/user.mapper.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  let usersService: UsersService;

  const mockAppConfig: AppConfig = {
    port: 3000,
    corsOrigin: '*',
    jwtSecret: 'test-secret-minimum-16-chars',
    jwtExpiresIn: '1d',
    geminiApiKey: '',
    mail: {
      host: 'localhost',
      port: 1025,
      secure: false,
      user: '',
      pass: '',
      from: 'noreply@cliniccare.local',
    },
    admin: {
      name: 'Seed Admin',
      email: 'Admin@ClinicCare.Local',
      password: 'SeedPassword123!',
    },
  };

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => (key === 'app' ? mockAppConfig : undefined),
          },
        },
      ],
    }).compile();

    usersService = moduleRef.get(UsersService);
    await usersService.onModuleInit();
  });

  it('seeds one admin account on startup with a hashed password', async () => {
    const admin = usersService.findByEmail('admin@cliniccare.local');
    expect(admin).toBeDefined();
    expect(admin?.role).toBe(UserRole.ADMIN);
    expect(admin?.name).toBe('Seed Admin');
    expect(admin?.passwordHash).not.toBe('SeedPassword123!');
    expect(
      await bcrypt.compare('SeedPassword123!', admin!.passwordHash),
    ).toBe(true);

    // Calling onModuleInit again should remain idempotent
    await expect(usersService.onModuleInit()).resolves.toBeUndefined();
    expect(usersService.findAll()).toHaveLength(1);
  });

  it('creates a user with default PATIENT role and normalized unique email', async () => {
    const created = await usersService.create({
      name: '  Jane Doe  ',
      email: 'Jane.Doe@Example.COM',
      password: 'Password123!',
    });

    expect(created.id).toBeDefined();
    expect(created.name).toBe('Jane Doe');
    expect(created.email).toBe('jane.doe@example.com');
    expect(created.role).toBe(UserRole.PATIENT);
    expect(created.createdAt).toBeInstanceOf(Date);
    expect(await bcrypt.compare('Password123!', created.passwordHash)).toBe(
      true,
    );

    const mapped = UserMapper.toResponse(created);
    expect(mapped).toEqual({
      id: created.id,
      name: 'Jane Doe',
      email: 'jane.doe@example.com',
      role: UserRole.PATIENT,
      createdAt: created.createdAt,
    });
    expect('passwordHash' in mapped).toBe(false);
  });

  it('rejects duplicate emails case-insensitively', async () => {
    await usersService.create({
      name: 'Dr. Smith',
      email: 'smith@cliniccare.local',
      password: 'Password123!',
      role: UserRole.DOCTOR,
    });

    await expect(
      usersService.create({
        name: 'Another Smith',
        email: 'SMITH@cliniccare.local',
        password: 'Password123!',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('finds users by id and throws NotFoundException when missing', async () => {
    const created = await usersService.create({
      name: 'Patient Zero',
      email: 'patient@cliniccare.local',
      password: 'Password123!',
    });

    expect(usersService.findById(created.id)?.email).toBe(
      'patient@cliniccare.local',
    );
    expect(usersService.findByIdOrFail(created.id).id).toBe(created.id);
    expect(() =>
      usersService.findByIdOrFail('00000000-0000-4000-8000-000000000000'),
    ).toThrow(NotFoundException);
  });
});
