import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, type JwtSignOptions } from '@nestjs/jwt';
import type { AppConfig } from '../../config/app.config.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

function resolveExpiresIn(rawValue: string): JwtSignOptions['expiresIn'] {
  if (/^\d+$/.test(rawValue)) {
    return Number(rawValue);
  }
  return rawValue as JwtSignOptions['expiresIn'];
}

@Module({
  imports: [
    UsersModule,
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const appConfig = configService.get<AppConfig>('app', { infer: true });
        const rawExpiresIn = appConfig?.jwtExpiresIn ?? '1d';

        return {
          secret: appConfig?.jwtSecret,
          signOptions: {
            expiresIn: resolveExpiresIn(rawExpiresIn),
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
