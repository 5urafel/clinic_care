import { registerAs } from '@nestjs/config';

export interface AppConfig {
  port: number;
  corsOrigin: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  geminiApiKey: string;
  mail: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
    from: string;
  };
  admin: {
    name: string;
    email: string;
    password: string;
  };
}

export const appConfig = registerAs('app', (): AppConfig => {
  const parsedPort = Number(process.env.PORT ?? 3000);
  const parsedMailPort = Number(process.env.MAIL_PORT ?? 587);

  return {
    port: Number.isNaN(parsedPort) ? 3000 : parsedPort,
    corsOrigin: process.env.CORS_ORIGIN ?? '*',
    jwtSecret: process.env.JWT_SECRET ?? '',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '1d',
    geminiApiKey: process.env.GEMINI_API_KEY ?? '',
    mail: {
      host: process.env.MAIL_HOST ?? 'localhost',
      port: Number.isNaN(parsedMailPort) ? 587 : parsedMailPort,
      secure: process.env.MAIL_SECURE === 'true',
      user: process.env.MAIL_USER ?? '',
      pass: process.env.MAIL_PASS ?? '',
      from: process.env.MAIL_FROM ?? 'ClinicCare <noreply@cliniccare.local>',
    },
    admin: {
      name: process.env.ADMIN_NAME ?? 'ClinicCare Admin',
      email: process.env.ADMIN_EMAIL ?? 'admin@cliniccare.local',
      password: process.env.ADMIN_PASSWORD ?? '',
    },
  };
});
