import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { UserRole } from '../../common/enums/user-role.enum.js';
import type { JwtPayload } from '../../common/types/auth.types.js';
import type { AppConfig } from '../../config/app.config.js';
import { UsersService } from '../users/users.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  let authService: AuthService;
  let usersService: UsersService;
  let jwtService: JwtService;

  const mockAppConfig: AppConfig = {
    port: 3000,
    corsOrigin: '*',
    jwtSecret: 'test-jwt-secret-at-least-16-chars',
    jwtExpiresIn: '1h',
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
      email: 'admin@cliniccare.local',
      password: 'AdminPassword123!',
    },
  };

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        JwtModule.register({
          secret: mockAppConfig.jwtSecret,
          signOptions: { expiresIn: '1h' },
        }),
      ],
      providers: [
        AuthService,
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
    authService = moduleRef.get(AuthService);
    jwtService = moduleRef.get(JwtService);
    await usersService.onModuleInit();
  });

  it('registers a new PATIENT, hashes password, and issues a JWT with expiry', async () => {
    const result = await authService.register({
      name: 'John Patient',
      email: 'John@Example.com',
      password: 'StrongPassword123!',
    });

    expect(result.user.role).toBe(UserRole.PATIENT);
    expect(result.user.email).toBe('john@example.com');
    expect('passwordHash' in result.user).toBe(false);
    expect(typeof result.accessToken).toBe('string');

    const storedUser = usersService.findByEmail('john@example.com');
    expect(storedUser).toBeDefined();
    expect(
      await bcrypt.compare('StrongPassword123!', storedUser!.passwordHash),
    ).toBe(true);

    const decoded = await jwtService.verifyAsync<JwtPayload>(
      result.accessToken,
      { secret: mockAppConfig.jwtSecret },
    );
    expect(decoded.sub).toBe(result.user.id);
    expect(decoded.role).toBe(UserRole.PATIENT);
    expect(typeof decoded.exp).toBe('number');
    expect(decoded.exp! - decoded.iat!).toBe(3600);
  });

  it('returns the exact same UnauthorizedException message for wrong email and wrong password', async () => {
    await authService.register({
      name: 'Jane Patient',
      email: 'jane@example.com',
      password: 'StrongPassword123!',
    });

    let wrongEmailError: unknown;
    try {
      await authService.login({
        email: 'nobody@example.com',
        password: 'StrongPassword123!',
      });
    } catch (err) {
      wrongEmailError = err;
    }

    let wrongPasswordError: unknown;
    try {
      await authService.login({
        email: 'jane@example.com',
        password: 'WrongPassword123!',
      });
    } catch (err) {
      wrongPasswordError = err;
    }

    expect(wrongEmailError).toBeInstanceOf(UnauthorizedException);
    expect(wrongPasswordError).toBeInstanceOf(UnauthorizedException);
    expect((wrongEmailError as UnauthorizedException).message).toBe(
      'Invalid email or password',
    );
    expect((wrongPasswordError as UnauthorizedException).message).toBe(
      'Invalid email or password',
    );
  });

  it('logs in seeded admin and retrieves profile without passwordHash', async () => {
    const loginResult = await authService.login({
      email: 'admin@cliniccare.local',
      password: 'AdminPassword123!',
    });

    expect(loginResult.user.role).toBe(UserRole.ADMIN);

    const profile = authService.getProfile(loginResult.user.id);
    expect(profile.email).toBe('admin@cliniccare.local');
    expect('passwordHash' in profile).toBe(false);
  });
});
