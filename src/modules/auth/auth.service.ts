import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UserRole } from '../../common/enums/user-role.enum.js';
import type { JwtPayload } from '../../common/types/auth.types.js';
import { UserResponseDto } from '../users/dto/user-response.dto.js';
import { User } from '../users/entities/user.entity.js';
import { UserMapper } from '../users/mappers/user.mapper.js';
import { UsersService } from '../users/users.service.js';
import { AuthResponseDto } from './dto/auth-response.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

@Injectable()
export class AuthService {
  private static readonly INVALID_CREDENTIALS_MESSAGE =
    'Invalid email or password';
  // Precomputed bcrypt hash used when an email is unknown so login timing remains uniform.
  private static readonly DUMMY_PASSWORD_HASH =
    '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponseDto> {
    const user = await this.usersService.create({
      name: dto.name,
      email: dto.email,
      password: dto.password,
      role: UserRole.PATIENT,
    });

    this.logger.log(`Registered patient account ${user.id}`);
    return this.buildAuthResponse(user);
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const user = this.usersService.findByEmail(dto.email);
    const hashToCompare = user?.passwordHash ?? AuthService.DUMMY_PASSWORD_HASH;
    const isPasswordValid = await bcrypt.compare(dto.password, hashToCompare);

    if (!user || !isPasswordValid) {
      this.logger.warn(`Failed login attempt for email ${dto.email.trim().toLowerCase()}`);
      throw new UnauthorizedException(AuthService.INVALID_CREDENTIALS_MESSAGE);
    }

    this.logger.log(`User ${user.id} (${user.role}) logged in`);
    return this.buildAuthResponse(user);
  }

  getProfile(userId: string): UserResponseDto {
    const user = this.usersService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('Invalid authentication token');
    }
    return UserMapper.toResponse(user);
  }

  private async buildAuthResponse(user: User): Promise<AuthResponseDto> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      user: UserMapper.toResponse(user),
    };
  }
}
