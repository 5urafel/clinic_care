import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '../enums/user-role.enum.js';
import type { RequestWithUser } from '../types/http.types.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { RolesGuard } from './roles.guard.js';

function createMockExecutionContext(
  request: Partial<RequestWithUser> & { header?: (name: string) => string | undefined },
): ExecutionContext {
  return {
    getHandler: () => (() => undefined),
    getClass: () => class MockController {},
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
      getNext: () => (() => undefined),
    }),
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  const jwtSecret = 'test-secret-minimum-16-chars';
  const jwtService = new JwtService({ secret: jwtSecret });
  const configService = {
    get: () => ({ jwtSecret }),
  } as unknown as ConfigService;

  it('allows routes marked with @Public() without checking token', async () => {
    const reflector = {
      getAllAndOverride: () => true,
    } as unknown as Reflector;
    const guard = new JwtAuthGuard(jwtService, configService, reflector);

    const ctx = createMockExecutionContext({ header: () => undefined });
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });

  it('rejects requests without a Bearer token', async () => {
    const reflector = {
      getAllAndOverride: () => false,
    } as unknown as Reflector;
    const guard = new JwtAuthGuard(jwtService, configService, reflector);

    const ctx = createMockExecutionContext({ header: () => undefined });
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('verifies valid JWT and attaches user onto request', async () => {
    const reflector = {
      getAllAndOverride: () => false,
    } as unknown as Reflector;
    const guard = new JwtAuthGuard(jwtService, configService, reflector);

    const token = await jwtService.signAsync({
      sub: 'user-123',
      email: 'doc@clinic.local',
      role: UserRole.DOCTOR,
    });

    const req: Partial<RequestWithUser> & {
      header: (name: string) => string | undefined;
    } = {
      header: (name: string) =>
        name.toLowerCase() === 'authorization' ? `Bearer ${token}` : undefined,
    };

    const ctx = createMockExecutionContext(req);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req.user).toEqual({
      id: 'user-123',
      email: 'doc@clinic.local',
      role: UserRole.DOCTOR,
    });
  });
});

describe('RolesGuard', () => {
  it('allows routes without @Roles() metadata', () => {
    const reflector = {
      getAllAndOverride: () => undefined,
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    const ctx = createMockExecutionContext({
      user: {
        id: 'u1',
        email: 'p@clinic.local',
        role: UserRole.PATIENT,
      },
    });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('allows user whose role matches @Roles() metadata', () => {
    const reflector = {
      getAllAndOverride: () => [UserRole.ADMIN, UserRole.DOCTOR],
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    const ctx = createMockExecutionContext({
      user: {
        id: 'u2',
        email: 'doc@clinic.local',
        role: UserRole.DOCTOR,
      },
    });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('throws ForbiddenException when user lacks required role', () => {
    const reflector = {
      getAllAndOverride: () => [UserRole.ADMIN],
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    const ctx = createMockExecutionContext({
      user: {
        id: 'u3',
        email: 'patient@clinic.local',
        role: UserRole.PATIENT,
      },
    });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });
});
