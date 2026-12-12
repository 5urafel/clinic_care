import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { UserRole } from '../../common/enums/user-role.enum.js';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import type { AppConfig } from '../../config/app.config.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { User } from './entities/user.entity.js';

@Injectable()
export class UsersService implements OnModuleInit {
  private static readonly BCRYPT_SALT_ROUNDS = 10;

  private readonly logger = new Logger(UsersService.name);
  private readonly usersById = new Map<string, User>();
  private readonly userIdsByEmail = new Map<string, string>();

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit(): Promise<void> {
    await this.seedAdminAccount();
  }

  async create(dto: CreateUserDto): Promise<User> {
    const normalizedEmail = this.normalizeEmail(dto.email);

    if (this.userIdsByEmail.has(normalizedEmail)) {
      throw new ConflictException('A user with this email already exists');
    }

    const passwordHash = await bcrypt.hash(
      dto.password,
      UsersService.BCRYPT_SALT_ROUNDS,
    );

    const user: User = {
      id: randomUUID(),
      name: dto.name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: dto.role ?? UserRole.PATIENT,
      createdAt: new Date(),
    };

    this.usersById.set(user.id, user);
    this.userIdsByEmail.set(normalizedEmail, user.id);

    this.logger.log(`Created user ${user.id} with role ${user.role}`);
    return user;
  }

  findByEmail(email: string): User | undefined {
    const normalizedEmail = this.normalizeEmail(email);
    const userId = this.userIdsByEmail.get(normalizedEmail);
    if (!userId) {
      return undefined;
    }
    return this.usersById.get(userId);
  }

  findById(id: string): User | undefined {
    return this.usersById.get(id);
  }

  findByIdOrFail(id: string): User {
    const user = this.findById(id);
    if (!user) {
      throw new NotFoundException(`User with id "${id}" not found`);
    }
    return user;
  }

  findByIdForActor(id: string, actor: AuthenticatedUser): User {
    if (actor.role !== UserRole.ADMIN && id !== actor.id) {
      throw new NotFoundException(`User with id "${id}" not found`);
    }
    return this.findByIdOrFail(id);
  }

  findAll(): User[] {
    return Array.from(this.usersById.values());
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private async seedAdminAccount(): Promise<void> {
    const appConfig = this.configService.get<AppConfig>('app', { infer: true });
    const admin = appConfig?.admin;

    if (!admin?.email || !admin.password) {
      this.logger.warn(
        'Admin seed credentials are not configured; skipping initial admin seed',
      );
      return;
    }

    const normalizedEmail = this.normalizeEmail(admin.email);
    if (this.userIdsByEmail.has(normalizedEmail)) {
      return;
    }

    await this.create({
      name: admin.name,
      email: normalizedEmail,
      password: admin.password,
      role: UserRole.ADMIN,
    });

    this.logger.log(`Seeded initial admin account: ${normalizedEmail}`);
  }
}
